"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requirePermission, requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { localInputToIso } from "@/lib/format";

/**
 * Ghi vết thao tác. Cột action là enum chỉ nhận create/update/delete, còn
 * entity mới là chỗ nói rõ đối tượng. Lỗi ở đây không làm hỏng nghiệp vụ
 * chính nhưng phải thấy được trong log, vì mất dấu vết âm thầm là tệ nhất.
 */
async function writeHistory(
  supabase: Awaited<ReturnType<typeof createClient>>,
  entry: {
    orderId: number;
    action: "create" | "update" | "delete";
    entity: string;
    description: string;
    actorId: number;
  },
) {
  const { error } = await supabase.from("order_history").insert({
    order_id: entry.orderId,
    action: entry.action,
    entity: entry.entity,
    description: entry.description,
    actor_id: entry.actorId,
  });
  if (error) {
    console.error("Không ghi được lịch sử đơn hàng:", error.message, entry);
  }
}

export type OrderFormState = { error: string | null };

type ItemInput = {
  productId: number | null;
  name: string;
  qty: number;
  unitPrice: number;
  discount: number;
};

function toNumber(value: FormDataEntryValue | null): number | null {
  const s = String(value ?? "").trim();
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/**
 * Ô datetime-local gửi lên "2026-12-20T16:00" không kèm múi giờ. Người dùng gõ
 * theo giờ Việt Nam, còn máy chủ chạy UTC, nên phải đổi qua localInputToIso
 * chứ không đưa thẳng cho `new Date()` — xem chú thích trong lib/format.
 */
function toTimestamp(value: FormDataEntryValue | null): string | null {
  return localInputToIso(String(value ?? ""));
}

export async function createOrder(
  _prev: OrderFormState,
  formData: FormData,
): Promise<OrderFormState> {
  // Server Action gọi được bằng POST trực tiếp, không chỉ qua giao diện,
  // nên phải kiểm quyền ngay đầu hàm chứ không dựa vào việc ẩn nút.
  const staff = await requirePermission("orders.create");
  const supabase = await createClient();

  const branchId = toNumber(formData.get("branch_id"));
  const statusId = toNumber(formData.get("status_id"));
  if (!branchId) return { error: "Vui lòng chọn chi nhánh." };
  if (!statusId) return { error: "Vui lòng chọn trạng thái đơn." };

  // --- Phần 1: khách hàng (chọn khách cũ hoặc tạo mới) ---
  let customerId = toNumber(formData.get("customer_id"));
  const newName = String(formData.get("customer_name") ?? "").trim();

  if (!customerId) {
    if (!newName) {
      return { error: "Vui lòng chọn khách cũ hoặc nhập tên khách mới." };
    }
    const { data: created, error: customerError } = await supabase
      .from("customers")
      .insert({
        full_name: newName,
        phone: String(formData.get("customer_phone") ?? "").trim() || null,
        address: String(formData.get("customer_address") ?? "").trim() || null,
        branch_id: branchId,
        channel_id: toNumber(formData.get("channel_id")),
        source_id: toNumber(formData.get("source_id")),
        referrer_id: toNumber(formData.get("referrer_id")),
        created_by: staff.id,
      })
      .select("id")
      .single();

    if (customerError || !created) {
      return { error: `Không tạo được khách hàng: ${customerError?.message}` };
    }
    customerId = created.id;
  }

  // --- Phần 4: sản phẩm / dịch vụ ---
  let items: ItemInput[];
  try {
    items = JSON.parse(String(formData.get("items") ?? "[]")) as ItemInput[];
  } catch {
    return { error: "Danh sách sản phẩm không đọc được." };
  }

  items = items.filter((it) => it.name?.trim());
  if (items.length === 0) {
    return { error: "Đơn hàng phải có ít nhất một sản phẩm hoặc dịch vụ." };
  }

  for (const it of items) {
    if (!(it.qty > 0)) return { error: `"${it.name}": số lượng phải lớn hơn 0.` };
    if (it.unitPrice < 0) return { error: `"${it.name}": đơn giá không được âm.` };
    if (it.discount < 0) return { error: `"${it.name}": chiết khấu không được âm.` };
    if (it.discount > it.qty * it.unitPrice) {
      return { error: `"${it.name}": chiết khấu vượt quá thành tiền.` };
    }
  }

  // Tỷ lệ hoa hồng và VAT phải đọc từ database, không lấy số client gửi lên.
  const productIds = items
    .map((it) => it.productId)
    .filter((id): id is number => typeof id === "number");

  const productRates = new Map<
    number,
    { code: string; commission_rate: number; vat_rate: number }
  >();

  if (productIds.length > 0) {
    const { data: products } = await supabase
      .from("products")
      .select("id, code, commission_rate, vat_rate")
      .in("id", productIds);
    products?.forEach((p) =>
      productRates.set(p.id, {
        code: p.code,
        commission_rate: p.commission_rate,
        vat_rate: p.vat_rate,
      }),
    );
  }

  // --- Tạo đơn. Mã đơn do trigger sinh, không gửi lên. ---
  const { data: order, error: orderError } = await supabase
    .from("orders")
    .insert({
      branch_id: branchId,
      customer_id: customerId,
      status_id: statusId,
      category_id: toNumber(formData.get("category_id")),
      campaign_id: toNumber(formData.get("campaign_id")),
      channel_id: toNumber(formData.get("channel_id")),
      source_id: toNumber(formData.get("source_id")),
      referrer_id: toNumber(formData.get("referrer_id")),
      shoot_at: toTimestamp(formData.get("shoot_at")),
      select_at: toTimestamp(formData.get("select_at")),
      edit_due_at: toTimestamp(formData.get("edit_due_at")),
      deliver_at: toTimestamp(formData.get("deliver_at")),
      makeup_at: toTimestamp(formData.get("makeup_at")),
      ceremony_at: toTimestamp(formData.get("ceremony_at")),
      wedding_outfit: String(formData.get("wedding_outfit") ?? "").trim() || null,
      wedding_note: String(formData.get("wedding_note") ?? "").trim() || null,
      note: String(formData.get("note") ?? "").trim() || null,
      created_by: staff.id,
    })
    .select("id, code")
    .single();

  if (orderError || !order) {
    return { error: `Không tạo được đơn hàng: ${orderError?.message}` };
  }

  // --- Dòng sản phẩm, kèm snapshot tỷ lệ tại thời điểm lưu ---
  const { error: itemsError } = await supabase.from("order_items").insert(
    items.map((it, i) => {
      const rate = it.productId ? productRates.get(it.productId) : undefined;
      return {
        order_id: order.id,
        product_id: it.productId,
        product_code_snapshot: rate?.code ?? null,
        product_name_snapshot: it.name.trim(),
        qty: it.qty,
        unit_price: it.unitPrice,
        discount: it.discount,
        commission_rate_snapshot: rate?.commission_rate ?? 0,
        vat_rate_snapshot: rate?.vat_rate ?? 0,
        sort_order: i,
      };
    }),
  );

  if (itemsError) {
    // Xoá đơn vừa tạo để không để lại đơn rỗng khi thêm dòng thất bại.
    await supabase.from("orders").delete().eq("id", order.id);
    return { error: `Không lưu được sản phẩm: ${itemsError.message}` };
  }

  // --- Phần 6: phân công, kèm snapshot hệ số cấp bậc ---
  type AssignmentInput = { role: string; staffId: number };
  let assignments: AssignmentInput[];
  try {
    const raw = JSON.parse(
      String(formData.get("assignments_json") ?? "[]"),
    ) as AssignmentInput[];
    assignments = raw.filter(
      (a) => typeof a.role === "string" && typeof a.staffId === "number",
    );
  } catch {
    assignments = [];
  }

  if (assignments.length > 0) {
    // Qua hàm riêng chứ không đọc thẳng bảng staff: người tạo đơn thường
    // không có quyền staff.view, đọc thẳng sẽ trả rỗng và hệ số âm thầm
    // tụt về 1 mà không ai biết.
    const { data: staffRows, error: multiplierError } = await supabase.rpc(
      "staff_commission_multiplier",
      { p_staff_ids: assignments.map((a) => a.staffId) },
    );

    if (multiplierError) {
      return { error: `Không đọc được hệ số cấp bậc: ${multiplierError.message}` };
    }

    // Dự án chưa sinh kiểu từ schema nên rpc trả về any, khai kiểu tại chỗ.
    type LevelMultiplier = { staff_id: number; multiplier: number | null };

    const multiplier = new Map<number, number>();
    (staffRows as LevelMultiplier[] | null)?.forEach((row) => {
      multiplier.set(row.staff_id, row.multiplier ?? 1);
    });

    const { error: assignError } = await supabase
      .from("order_assignments")
      .insert(
        assignments.map((a) => ({
          order_id: order.id,
          staff_id: a.staffId,
          role_type: a.role,
          level_multiplier_snapshot: multiplier.get(a.staffId) ?? 1,
        })),
      );

    if (assignError) {
      return { error: `Không lưu được phân công: ${assignError.message}` };
    }
  }

  await writeHistory(supabase, {
    orderId: order.id,
    action: "create",
    entity: "order",
    description: `Tạo đơn ${order.code} với ${items.length} dòng sản phẩm`,
    actorId: staff.id,
  });

  revalidatePath("/orders");
  revalidatePath("/");

  // redirect ném lỗi để dừng render, nên phải gọi ngoài try/catch.
  redirect(`/orders/${order.id}`);
}

// =====================================================================
// Thanh toán
// =====================================================================

export type PaymentFormState = { error: string | null; ok: boolean };

export async function recordPayment(
  _prev: PaymentFormState,
  formData: FormData,
): Promise<PaymentFormState> {
  const staff = await requirePermission("orders.payment.create");
  const supabase = await createClient();

  const orderId = toNumber(formData.get("order_id"));
  const amount = toNumber(formData.get("amount"));
  const method = String(formData.get("method") ?? "transfer");
  const walletTarget = String(formData.get("wallet_target") ?? "personal");

  if (!orderId) return { error: "Thiếu mã đơn hàng.", ok: false };
  if (!amount || amount <= 0) {
    return { error: "Số tiền phải lớn hơn 0.", ok: false };
  }
  if (method !== "cash" && method !== "transfer") {
    return { error: "Hình thức thanh toán không hợp lệ.", ok: false };
  }

  // Đọc lại công nợ từ database thay vì tin số hiển thị trên màn hình, vì
  // người khác có thể vừa thu một khoản khác cho cùng đơn này.
  const { data: order } = await supabase
    .from("orders")
    .select("id, code, remaining_amount, is_locked")
    .eq("id", orderId)
    .maybeSingle();

  if (!order) return { error: "Không tìm thấy đơn hàng.", ok: false };
  if (order.is_locked) {
    return { error: "Đơn đã khoá, không ghi nhận thêm thanh toán được.", ok: false };
  }
  if (amount > order.remaining_amount) {
    return {
      error: `Số tiền vượt quá công nợ còn lại (${order.remaining_amount.toLocaleString("vi-VN")}đ).`,
      ok: false,
    };
  }

  const paidAt = toTimestamp(formData.get("paid_at")) ?? new Date().toISOString();
  const note = String(formData.get("note") ?? "").trim() || null;
  const accountId = walletTarget === "personal" ? null : Number(walletTarget);

  const { data: payment, error: paymentError } = await supabase
    .from("order_payments")
    .insert({
      order_id: orderId,
      amount,
      method,
      wallet_account_id: accountId,
      collected_by: staff.id,
      paid_at: paidAt,
      note,
    })
    .select("id")
    .single();

  if (paymentError || !payment) {
    return { error: `Không ghi nhận được: ${paymentError?.message}`, ok: false };
  }

  // Tiền thu được phải vào sổ ví, nếu không nó biến mất khỏi dòng tiền.
  // Lệnh thu được duyệt ngay: tiền đã cầm trên tay rồi, không phải đề nghị.
  const now = new Date().toISOString();
  const { error: walletError } = await supabase.from("wallet_transactions").insert({
    kind: "order_collection",
    amount,
    order_payment_id: payment.id,
    to_staff_id: accountId === null ? staff.id : null,
    to_account_id: accountId,
    source_fund: method,
    delivery_method: method,
    status: "approved",
    approved_by: staff.id,
    approved_at: now,
    occurred_on: paidAt.slice(0, 10),
    note: `Thu tiền đơn ${order.code}`,
    created_by: staff.id,
  });

  if (walletError) {
    // Không để khoản thu tồn tại mà không có dấu vết trong ví.
    await supabase.from("order_payments").delete().eq("id", payment.id);
    return { error: `Không ghi được vào ví: ${walletError.message}`, ok: false };
  }

  await writeHistory(supabase, {
    orderId,
    action: "create",
    entity: "payment",
    description: `Thu ${amount.toLocaleString("vi-VN")}đ bằng ${
      method === "cash" ? "tiền mặt" : "chuyển khoản"
    }`,
    actorId: staff.id,
  });

  revalidatePath(`/orders/${orderId}`);
  revalidatePath("/orders");
  revalidatePath("/");

  return { error: null, ok: true };
}

export async function deletePayment(formData: FormData): Promise<void> {
  const staff = await requirePermission("orders.payment.delete");
  const supabase = await createClient();

  const paymentId = toNumber(formData.get("payment_id"));
  const orderId = toNumber(formData.get("order_id"));
  if (!paymentId || !orderId) return;

  const { data: payment } = await supabase
    .from("order_payments")
    .select("amount")
    .eq("id", paymentId)
    .maybeSingle();

  // Lệnh thu trong ví biến mất theo nhờ khoá ngoại on delete cascade.
  const { error } = await supabase
    .from("order_payments")
    .delete()
    .eq("id", paymentId);

  if (!error && payment) {
    await writeHistory(supabase, {
      orderId,
      action: "delete",
      entity: "payment",
      description: `Xoá khoản thu ${payment.amount.toLocaleString("vi-VN")}đ`,
      actorId: staff.id,
    });
  }

  revalidatePath(`/orders/${orderId}`);
  revalidatePath("/orders");
  revalidatePath("/");
}

// =====================================================================
// Trạng thái và khoá đơn
// =====================================================================

export type StatusFormState = { error: string | null };

export async function changeOrderStatus(
  _prev: StatusFormState,
  formData: FormData,
): Promise<StatusFormState> {
  const staff = await requirePermission("orders.status");
  const supabase = await createClient();

  const orderId = toNumber(formData.get("order_id"));
  const statusId = toNumber(formData.get("status_id"));
  if (!orderId || !statusId) return { error: "Thiếu thông tin cần thiết." };

  const { data: order } = await supabase
    .from("orders")
    .select("id, is_locked, status_id, order_statuses ( name )")
    .eq("id", orderId)
    .maybeSingle();

  if (!order) return { error: "Không tìm thấy đơn hàng." };
  if (order.status_id === statusId) return { error: null };

  // Trigger dưới database cũng chặn, nhưng chặn sớm ở đây để báo câu dễ hiểu
  // thay vì ném lỗi Postgres lên màn hình.
  if (order.is_locked && !staff.isOwner) {
    return { error: "Đơn đã khoá. Liên hệ chủ studio để mở khoá." };
  }

  const { data: newStatus } = await supabase
    .from("order_statuses")
    .select("name")
    .eq("id", statusId)
    .maybeSingle();

  if (!newStatus) return { error: "Trạng thái không tồn tại." };

  const { error } = await supabase
    .from("orders")
    .update({ status_id: statusId })
    .eq("id", orderId);

  if (error) return { error: `Không đổi được trạng thái: ${error.message}` };

  const oldName =
    (Array.isArray(order.order_statuses)
      ? order.order_statuses[0]
      : order.order_statuses
    )?.name ?? "—";

  await writeHistory(supabase, {
    orderId,
    action: "update",
    entity: "status",
    description: `Chuyển trạng thái: ${oldName} → ${newStatus.name}`,
    actorId: staff.id,
  });

  revalidatePath(`/orders/${orderId}`);
  revalidatePath("/orders");
  revalidatePath("/");
  return { error: null };
}

export async function toggleOrderLock(
  _prev: StatusFormState,
  formData: FormData,
): Promise<StatusFormState> {
  const supabase = await createClient();
  const orderId = toNumber(formData.get("order_id"));
  const lock = String(formData.get("lock")) === "true";
  if (!orderId) return { error: "Thiếu mã đơn hàng." };

  // Khoá đơn thì ai sửa được đơn cũng làm được, nhưng mở khoá chỉ chủ studio,
  // vì mở khoá là cho phép sửa lại số liệu đã chốt sổ.
  const staff = lock
    ? await requirePermission("orders.edit")
    : await requireStaff();

  if (!lock && !staff.isOwner) {
    return { error: "Chỉ chủ studio mới mở khoá được đơn đã chốt." };
  }

  // Ràng buộc orders_locked_consistent bắt is_locked phải khớp với
  // locked_at, nên ba cột này luôn đi cùng nhau.
  const { error } = await supabase
    .from("orders")
    .update({
      is_locked: lock,
      locked_at: lock ? new Date().toISOString() : null,
      locked_by: lock ? staff.id : null,
    })
    .eq("id", orderId);

  if (error) {
    return { error: `Không đổi được trạng thái khoá: ${error.message}` };
  }

  await writeHistory(supabase, {
    orderId,
    action: "update",
    entity: "order",
    description: lock ? "Khoá đơn, chốt số liệu" : "Mở khoá đơn",
    actorId: staff.id,
  });

  revalidatePath(`/orders/${orderId}`);
  revalidatePath("/orders");
  return { error: null };
}

// =====================================================================
// Chỉnh sửa thông tin đơn (khách hàng, lịch hẹn, phân loại, dịch vụ cưới)
// =====================================================================

export type EditOrderState = { error: string | null; ok: boolean };

export async function updateOrderInfo(
  _prev: EditOrderState,
  formData: FormData,
): Promise<EditOrderState> {
  const staff = await requirePermission("orders.edit");
  const supabase = await createClient();

  const orderId = toNumber(formData.get("order_id"));
  if (!orderId) return { error: "Thiếu mã đơn hàng.", ok: false };

  const { data: order } = await supabase
    .from("orders")
    .select("id, is_locked")
    .eq("id", orderId)
    .maybeSingle();

  if (!order) return { error: "Không tìm thấy đơn hàng.", ok: false };
  if (order.is_locked && !staff.isOwner) {
    return { error: "Đơn đã khoá. Liên hệ chủ studio để mở khoá.", ok: false };
  }

  const payload: Record<string, unknown> = {};

  // Lịch hẹn
  for (const col of [
    "shoot_at", "select_at", "edit_due_at", "deliver_at",
    "makeup_at", "ceremony_at",
  ]) {
    const raw = formData.get(col);
    if (raw !== null) payload[col] = toTimestamp(raw);
  }

  // Phân loại
  for (const col of [
    "category_id", "campaign_id", "channel_id", "source_id",
  ]) {
    const raw = formData.get(col);
    if (raw !== null) payload[col] = toNumber(raw);
  }

  // Khách hàng: chỉ cho đổi khi gửi trường
  const newCustomerId = toNumber(formData.get("customer_id"));
  if (newCustomerId) payload.customer_id = newCustomerId;

  // Người giới thiệu
  const rawReferrer = formData.get("referrer_id");
  if (rawReferrer !== null) payload.referrer_id = toNumber(rawReferrer);

  // Dịch vụ ngày cưới
  const wOutfit = formData.get("wedding_outfit");
  if (wOutfit !== null) payload.wedding_outfit = String(wOutfit).trim() || null;
  const wNote = formData.get("wedding_note");
  if (wNote !== null) payload.wedding_note = String(wNote).trim() || null;

  // Ghi chú
  const note = formData.get("note");
  if (note !== null) payload.note = String(note).trim() || null;

  if (Object.keys(payload).length === 0) {
    return { error: null, ok: true };
  }

  const { error } = await supabase
    .from("orders")
    .update(payload)
    .eq("id", orderId);

  if (error) {
    return { error: `Không cập nhật được: ${error.message}`, ok: false };
  }

  await writeHistory(supabase, {
    orderId,
    action: "update",
    entity: "order",
    description: `Sửa thông tin đơn: ${Object.keys(payload).join(", ")}`,
    actorId: staff.id,
  });

  revalidatePath(`/orders/${orderId}`);
  revalidatePath("/orders");
  revalidatePath("/calendar");
  return { error: null, ok: true };
}

// =====================================================================
// Chỉnh sửa sản phẩm & giảm giá đơn
// =====================================================================

type OrderItemInput = {
  id: number | null;
  name: string;
  qty: number;
  unitPrice: number;
  discount: number;
  productId: number | null;
};

export async function updateOrderItems(
  _prev: EditOrderState,
  formData: FormData,
): Promise<EditOrderState> {
  const staff = await requirePermission("orders.edit");
  const supabase = await createClient();

  const orderId = toNumber(formData.get("order_id"));
  if (!orderId) return { error: "Thiếu mã đơn hàng.", ok: false };

  const { data: order } = await supabase
    .from("orders")
    .select("id, is_locked")
    .eq("id", orderId)
    .maybeSingle();

  if (!order) return { error: "Không tìm thấy đơn hàng.", ok: false };
  if (order.is_locked && !staff.isOwner) {
    return { error: "Đơn đã khoá. Liên hệ chủ studio để mở khoá.", ok: false };
  }

  // Cập nhật giảm giá đơn
  const discountAmount = toNumber(formData.get("discount_amount"));
  if (discountAmount !== null && discountAmount < 0) {
    return { error: "Giảm giá đơn không được âm.", ok: false };
  }

  let items: OrderItemInput[];
  try {
    items = JSON.parse(String(formData.get("items_json") ?? "[]")) as OrderItemInput[];
  } catch {
    return { error: "Danh sách sản phẩm không đọc được.", ok: false };
  }

  items = items.filter((it) => it.name?.trim());
  if (items.length === 0) {
    return { error: "Đơn hàng phải có ít nhất một sản phẩm hoặc dịch vụ.", ok: false };
  }

  for (const it of items) {
    if (!(it.qty > 0)) return { error: `"${it.name}": số lượng phải lớn hơn 0.`, ok: false };
    if (it.unitPrice < 0) return { error: `"${it.name}": đơn giá không được âm.`, ok: false };
    if (it.discount < 0) return { error: `"${it.name}": chiết khấu không được âm.`, ok: false };
    if (it.discount > it.qty * it.unitPrice) {
      return { error: `"${it.name}": chiết khấu vượt quá thành tiền.`, ok: false };
    }
  }

  // Lấy tỷ lệ hoa hồng & VAT từ DB
  const productIds = items
    .map((it) => it.productId)
    .filter((id): id is number => typeof id === "number");

  const productRates = new Map<
    number,
    { code: string; commission_rate: number; vat_rate: number }
  >();

  if (productIds.length > 0) {
    const { data: products } = await supabase
      .from("products")
      .select("id, code, commission_rate, vat_rate")
      .in("id", productIds);
    products?.forEach((p) =>
      productRates.set(p.id, {
        code: p.code,
        commission_rate: p.commission_rate,
        vat_rate: p.vat_rate,
      }),
    );
  }

  // Xoá dòng cũ, thêm lại dòng mới
  await supabase.from("order_items").delete().eq("order_id", orderId);

  const { error: itemsError } = await supabase.from("order_items").insert(
    items.map((it, i) => {
      const rate = it.productId ? productRates.get(it.productId) : undefined;
      return {
        order_id: orderId,
        product_id: it.productId,
        product_code_snapshot: rate?.code ?? null,
        product_name_snapshot: it.name.trim(),
        qty: it.qty,
        unit_price: it.unitPrice,
        discount: it.discount,
        commission_rate_snapshot: rate?.commission_rate ?? 0,
        vat_rate_snapshot: rate?.vat_rate ?? 0,
        sort_order: i,
      };
    }),
  );

  if (itemsError) {
    return { error: `Không lưu được sản phẩm: ${itemsError.message}`, ok: false };
  }

  // Cập nhật giảm giá đơn nếu có thay đổi
  if (discountAmount !== null) {
    const { error: discountError } = await supabase
      .from("orders")
      .update({ discount_amount: discountAmount })
      .eq("id", orderId);

    if (discountError) {
      return { error: `Không cập nhật giảm giá: ${discountError.message}`, ok: false };
    }
  }

  await writeHistory(supabase, {
    orderId,
    action: "update",
    entity: "order_item",
    description: `Cập nhật ${items.length} dòng sản phẩm${discountAmount !== null ? `, giảm giá đơn: ${discountAmount.toLocaleString("vi-VN")}đ` : ""}`,
    actorId: staff.id,
  });

  revalidatePath(`/orders/${orderId}`);
  revalidatePath("/orders");
  revalidatePath("/");
  return { error: null, ok: true };
}

// =====================================================================
// Xoá đơn hàng
// =====================================================================

export async function deleteOrder(
  _prev: EditOrderState,
  formData: FormData,
): Promise<EditOrderState> {
  const staff = await requirePermission("orders.delete");
  const supabase = await createClient();

  const orderId = toNumber(formData.get("order_id"));
  if (!orderId) return { error: "Thiếu mã đơn hàng.", ok: false };

  const { data: order } = await supabase
    .from("orders")
    .select("id, code, is_locked")
    .eq("id", orderId)
    .maybeSingle();

  if (!order) return { error: "Không tìm thấy đơn hàng.", ok: false };
  if (order.is_locked && !staff.isOwner) {
    return { error: "Đơn đã khoá. Liên hệ chủ studio để mở khoá trước.", ok: false };
  }

  // Các bảng con (order_items, order_assignments, order_payments, order_history,
  // albums, order_reviews) đều có ON DELETE CASCADE nên sẽ bị xoá theo.
  const { error } = await supabase.from("orders").delete().eq("id", order.id);

  if (error) {
    return { error: `Không xoá được đơn: ${error.message}`, ok: false };
  }

  revalidatePath("/orders");
  revalidatePath("/");
  revalidatePath("/calendar");
  redirect("/orders");
}

// =====================================================================
// Cập nhật phân công (xoá hết rồi thêm lại)
// =====================================================================

export async function updateOrderAssignments(
  _prev: EditOrderState,
  formData: FormData,
): Promise<EditOrderState> {
  const staff = await requirePermission("orders.edit");
  const supabase = await createClient();

  const orderId = toNumber(formData.get("order_id"));
  if (!orderId) return { error: "Thiếu mã đơn hàng.", ok: false };

  const { data: order } = await supabase
    .from("orders")
    .select("id, is_locked")
    .eq("id", orderId)
    .maybeSingle();

  if (!order) return { error: "Không tìm thấy đơn hàng.", ok: false };
  if (order.is_locked && !staff.isOwner) {
    return { error: "Đơn đã khoá.", ok: false };
  }

  type AssignmentInput = { role: string; staffId: number };
  let assignments: AssignmentInput[];
  try {
    assignments = JSON.parse(
      String(formData.get("assignments_json") ?? "[]"),
    ) as AssignmentInput[];
    assignments = assignments.filter(
      (a) => typeof a.role === "string" && typeof a.staffId === "number",
    );
  } catch {
    assignments = [];
  }

  // Xoá phân công cũ
  await supabase.from("order_assignments").delete().eq("order_id", orderId);

  if (assignments.length > 0) {
    // Lấy hệ số cấp bậc
    const { data: staffRows } = await supabase.rpc(
      "staff_commission_multiplier",
      { p_staff_ids: assignments.map((a) => a.staffId) },
    );

    type LevelMultiplier = { staff_id: number; multiplier: number | null };
    const multiplier = new Map<number, number>();
    (staffRows as LevelMultiplier[] | null)?.forEach((row) => {
      multiplier.set(row.staff_id, row.multiplier ?? 1);
    });

    const { error: assignError } = await supabase
      .from("order_assignments")
      .insert(
        assignments.map((a) => ({
          order_id: orderId,
          staff_id: a.staffId,
          role_type: a.role,
          level_multiplier_snapshot: multiplier.get(a.staffId) ?? 1,
        })),
      );

    if (assignError) {
      return { error: `Không lưu được phân công: ${assignError.message}`, ok: false };
    }
  }

  await writeHistory(supabase, {
    orderId,
    action: "update",
    entity: "assignment",
    description: `Cập nhật phân công: ${assignments.length} người`,
    actorId: staff.id,
  });

  revalidatePath(`/orders/${orderId}`);
  return { error: null, ok: true };
}
