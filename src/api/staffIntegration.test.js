import * as apiClientModule from "./apiClient";
import staffApi, {
  getAllStaff,
  getStaffByEmail,
  getOutOfZoneStaff,
  getStaffMonthlyAvailability,
  getStaffAvailability,
  getStaffDutyLogs,
  getAllStaffEarnings,
} from "./staffApi";
import { supabase } from "../supabase";

jest.mock("../supabase", () => ({
  supabase: {
    from: jest.fn(),
    channel: jest.fn(() => ({
      on: jest.fn().mockReturnThis(),
      subscribe: jest.fn(),
    })),
    removeChannel: jest.fn(),
  },
}));

describe("Staff Read-Only Frontend Integration (Step 2C Verification)", () => {
  const testStaffUuid = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";
  const testStaffEmail = "rajesh.kumar@neatify.app";

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // 1. Staff directory & pagination
  it("verifies staff directory loads via FastAPI with multi-page pagination", async () => {
    const page1 = {
      items: [{ id: testStaffUuid, name: "Rajesh Kumar", email: testStaffEmail }],
      total: 2,
      limit: 100,
      offset: 0,
      has_more: true,
    };
    const page2 = {
      items: [{ id: "b2c3d4e5-f6a7-8901-bcde-f12345678901", name: "Suresh Patel", email: "suresh@neatify.app" }],
      total: 2,
      limit: 100,
      offset: 100,
      has_more: false,
    };

    const requestSpy = jest
      .spyOn(apiClientModule, "request")
      .mockResolvedValueOnce(page1)
      .mockResolvedValueOnce(page2);

    const allStaff = await getAllStaff();
    expect(requestSpy).toHaveBeenCalledTimes(2);
    expect(allStaff.length).toBe(2);
    expect(allStaff[0].name).toBe("Rajesh Kumar");
    expect(allStaff[1].name).toBe("Suresh Patel");
    // Ensure zero Supabase calls were made
    expect(supabase.from).not.toHaveBeenCalled();
  });

  // 2. Staff lookup by email
  it("verifies staff lookup by email calls FastAPI endpoint", async () => {
    const mockProfile = {
      id: testStaffUuid,
      name: "Rajesh Kumar",
      email: testStaffEmail,
      phone: "+919876543210",
      assigned_count: 5,
    };

    const requestSpy = jest.spyOn(apiClientModule, "request").mockResolvedValueOnce(mockProfile);

    const profile = await getStaffByEmail(testStaffEmail);
    expect(requestSpy).toHaveBeenCalledWith(
      `/staff/by-email/${encodeURIComponent(testStaffEmail)}`,
      { method: "GET" }
    );
    expect(profile.id).toBe(testStaffUuid);
    expect(profile.name).toBe("Rajesh Kumar");
    expect(supabase.from).not.toHaveBeenCalled();
  });

  // 3. Out-of-zone staff
  it("verifies out-of-zone staff listing calls FastAPI endpoint", async () => {
    const mockOutOfZone = {
      items: [{ id: testStaffUuid, name: "Rajesh Kumar", distance_km: 15.2 }],
      count: 1,
    };

    const requestSpy = jest.spyOn(apiClientModule, "request").mockResolvedValueOnce(mockOutOfZone);

    const res = await getOutOfZoneStaff();
    expect(requestSpy).toHaveBeenCalledWith("/staff/out-of-zone", { method: "GET" });
    expect(res.count).toBe(1);
    expect(res.items[0].distance_km).toBe(15.2);
    expect(supabase.from).not.toHaveBeenCalled();
  });

  // 4. Monthly availability overview
  it("verifies monthly availability overview calls FastAPI endpoint", async () => {
    const mockAvailability = {
      month: "2026-11",
      total_records: 1,
      data: [{ staff_email: testStaffEmail, calendar_data: { "2026-11-15": "leave" } }],
    };

    const requestSpy = jest.spyOn(apiClientModule, "request").mockResolvedValueOnce(mockAvailability);

    const res = await getStaffMonthlyAvailability("2026-11");
    expect(requestSpy).toHaveBeenCalledWith("/staff/availability?month=2026-11", { method: "GET" });
    expect(res.total_records).toBe(1);
    expect(res.data[0].staff_email).toBe(testStaffEmail);
    expect(supabase.from).not.toHaveBeenCalled();
  });

  // 5. Individual staff availability
  it("verifies individual staff availability calls FastAPI endpoint", async () => {
    const mockStaffAvail = {
      staff_id: testStaffUuid,
      month: "2026-11",
      calendar_data: { "2026-11-20": "working" },
    };

    const requestSpy = jest.spyOn(apiClientModule, "request").mockResolvedValueOnce(mockStaffAvail);

    const res = await getStaffAvailability(testStaffUuid, "2026-11");
    expect(requestSpy).toHaveBeenCalledWith(`/staff/${testStaffUuid}/availability?month=2026-11`, {
      method: "GET",
    });
    expect(res.calendar_data["2026-11-20"]).toBe("working");
    expect(supabase.from).not.toHaveBeenCalled();
  });

  // 6. Duty logs
  it("verifies staff duty logs call FastAPI endpoint", async () => {
    const mockDutyLogs = {
      staff_id: testStaffUuid,
      today_duty_minutes: 240,
      weekly_duty_minutes: 1200,
      monthly_duty_minutes: 4800,
      entries: [{ date: "2026-11-19", minutes: 240 }],
    };

    const requestSpy = jest.spyOn(apiClientModule, "request").mockResolvedValueOnce(mockDutyLogs);

    const res = await getStaffDutyLogs(testStaffUuid);
    expect(requestSpy).toHaveBeenCalledWith(`/staff/${testStaffUuid}/duty-logs`, { method: "GET" });
    expect(res.today_duty_minutes).toBe(240);
    expect(res.entries.length).toBe(1);
    expect(supabase.from).not.toHaveBeenCalled();
  });

  // 7. Enhanced earnings with Step 2B contract & calculation compatibility
  it("verifies enhanced earnings response parsing and paid calculations", async () => {
    const mockEarnings = {
      items: [
        {
          id: "earn-1",
          booking_id: "bk-101",
          staff_email: testStaffEmail,
          Customer_Name: "Aarav Sharma",
          AMOUNT: 1200.0,
          earned_at: "2026-11-18T10:00:00Z",
          payment_status: "paid",
          paid_at: "2026-11-18T12:00:00Z",
          service_title: "Deep Cleaning",
          booking_date: "2026-11-18",
          work_status: "COMPLETED",
          booking_metadata: { tier: "premium" },
        },
        {
          id: "earn-2",
          booking_id: "bk-102",
          staff_email: testStaffEmail,
          Customer_Name: "Pooja Verma",
          AMOUNT: 800.0,
          earned_at: "2026-11-19T09:00:00Z",
          payment_status: "pending",
          paid_at: null,
          service_title: "Kitchen Cleaning",
          booking_date: "2026-11-19",
          work_status: "IN_PROGRESS",
          booking_metadata: null,
        },
      ],
      total: 2,
      limit: 100,
      offset: 0,
      has_more: false,
    };

    jest.spyOn(apiClientModule, "request").mockResolvedValueOnce(mockEarnings);

    const items = await getAllStaffEarnings(testStaffUuid);
    expect(items.length).toBe(2);

    // Verify calculation logic: Paid only
    let totalPaid = 0;
    let paidCount = 0;
    items.forEach((item) => {
      const status = (item.status || item.payment_status || "").toLowerCase();
      if (status === "paid") {
        totalPaid += parseFloat(item.AMOUNT ?? item.amount ?? 0);
        paidCount += 1;
      }
    });

    expect(totalPaid).toBe(1200.0);
    expect(paidCount).toBe(1);

    // Verify handling of record with null booking_metadata
    const recordWithoutMeta = items[1];
    expect(recordWithoutMeta.booking_metadata).toBeNull();
    expect(recordWithoutMeta.Customer_Name).toBe("Pooja Verma");
    expect(recordWithoutMeta.service_title).toBe("Kitchen Cleaning");
    expect(recordWithoutMeta.AMOUNT).toBe(800.0);
    expect(supabase.from).not.toHaveBeenCalled();
  });

  // 8. Enhanced earnings with missing / null metadata does not crash
  it("handles earnings records with absent metadata gracefully", async () => {
    const mockMinimalEarnings = {
      items: [
        {
          id: "earn-bare",
          booking_id: "bk-bare",
          AMOUNT: 500,
          payment_status: "paid",
          // Customer_Name, service_title, booking_metadata omitted
        },
      ],
      total: 1,
      limit: 100,
      offset: 0,
      has_more: false,
    };

    jest.spyOn(apiClientModule, "request").mockResolvedValueOnce(mockMinimalEarnings);

    const items = await getAllStaffEarnings(testStaffUuid);
    expect(items.length).toBe(1);

    // Verify mapping safely handles undefined/null fields
    const formatted = items.map((e) => ({
      amount: parseFloat(e.AMOUNT ?? e.amount ?? 0),
      service_title: e.service_title || e.service_name || "Service Details",
      customer_name: e.Customer_Name || e.customer_name || "N/A",
      booking_date: e.booking_date || (e.earned_at ? String(e.earned_at).split("T")[0] : "N/A"),
      status: e.status || e.payment_status || "pending",
      paid_date: e.paid_date || e.paid_at || null,
    }));

    expect(formatted[0].service_title).toBe("Service Details");
    expect(formatted[0].customer_name).toBe("N/A");
    expect(formatted[0].booking_date).toBe("N/A");
    expect(formatted[0].amount).toBe(500);
    expect(formatted[0].status).toBe("paid");
  });

  // 9. Error states do not swallow or fall back to Supabase
  it("propagates API errors without silent fallback to Supabase", async () => {
    const backendError = new Error("Backend connection refused on 8001");
    jest.spyOn(apiClientModule, "request").mockRejectedValueOnce(backendError);

    await expect(getAllStaffEarnings(testStaffUuid)).rejects.toThrow("Backend connection refused on 8001");
    expect(supabase.from).not.toHaveBeenCalled();
  });
});
