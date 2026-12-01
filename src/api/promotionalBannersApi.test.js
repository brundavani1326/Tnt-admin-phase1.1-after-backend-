import * as apiClientModule from "./apiClient";
import promotionalBannersApi, {
  getPromotionalBanners,
  getPromotionalBanner,
  createPromotionalBanner,
  updatePromotionalBanner,
  deletePromotionalBanner,
  uploadPromotionalBanner,
  togglePromotionalBannerActive,
  reorderPromotionalBanners,
  getBannerLocations,
  validateRedirectUrl,
} from "./promotionalBannersApi";

describe("Promotional Banners API Unit & Regression Tests (Step 3B)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ========================================================
  // 1. Redirect URL Validation Rules (validateRedirectUrl)
  // ========================================================
  describe("validateRedirectUrl Security & Format Specification", () => {
    it("accepts valid standard HTTPS website URLs", () => {
      const res = validateRedirectUrl("https://partner.neatify.com/campaign");
      expect(res.valid).toBe(true);
      expect(res.cleanUrl).toBe("https://partner.neatify.com/campaign");
      expect(res.error).toBeUndefined();
    });

    it("accepts valid WhatsApp deep links", () => {
      const res = validateRedirectUrl("https://wa.me/919999999999?text=HelloNeatify");
      expect(res.valid).toBe(true);
      expect(res.cleanUrl).toBe("https://wa.me/919999999999?text=HelloNeatify");
    });

    it("accepts valid Instagram URLs", () => {
      const res = validateRedirectUrl("https://www.instagram.com/neatify_official");
      expect(res.valid).toBe(true);
      expect(res.cleanUrl).toBe("https://www.instagram.com/neatify_official");
    });

    it("trims leading and trailing whitespace from valid URLs", () => {
      const res = validateRedirectUrl("   https://neatify.in/offers   ");
      expect(res.valid).toBe(true);
      expect(res.cleanUrl).toBe("https://neatify.in/offers");
    });

    it("allows empty/null/undefined URL when required is false (optional)", () => {
      expect(validateRedirectUrl("", false)).toEqual({ valid: true, cleanUrl: null });
      expect(validateRedirectUrl(null, false)).toEqual({ valid: true, cleanUrl: null });
      expect(validateRedirectUrl(undefined, false)).toEqual({ valid: true, cleanUrl: null });
      expect(validateRedirectUrl("   ", false)).toEqual({ valid: true, cleanUrl: null });
    });

    it("rejects empty/null/undefined/whitespace URL when required is true", () => {
      const r1 = validateRedirectUrl("", true);
      expect(r1.valid).toBe(false);
      expect(r1.error).toContain("A valid HTTPS 'redirect_url' is required");

      const r2 = validateRedirectUrl(null, true);
      expect(r2.valid).toBe(false);

      const r3 = validateRedirectUrl(undefined, true);
      expect(r3.valid).toBe(false);

      const r4 = validateRedirectUrl("    ", true);
      expect(r4.valid).toBe(false);
    });

    it("rejects URLs exceeding 2048 characters", () => {
      const longPath = "a".repeat(2040);
      const longUrl = `https://example.com/${longPath}`;
      const res = validateRedirectUrl(longUrl);
      expect(res.valid).toBe(false);
      expect(res.error).toContain("exceeds maximum allowed length of 2048 characters");
    });

    it("rejects URLs containing unencoded spaces", () => {
      const res = validateRedirectUrl("https://example.com/promo path/deal");
      expect(res.valid).toBe(false);
      expect(res.error).toContain("must not contain unencoded spaces");
    });

    it("rejects forbidden schemes (javascript:, data:, file:, vbscript:)", () => {
      const jsRes = validateRedirectUrl("javascript:alert(document.cookie)");
      expect(jsRes.valid).toBe(false);
      expect(jsRes.error).toContain("Forbidden scheme detected");

      const dataRes = validateRedirectUrl("data:text/html,<script>alert(1)</script>");
      expect(dataRes.valid).toBe(false);
      expect(dataRes.error).toContain("Forbidden scheme detected");

      const fileRes = validateRedirectUrl("file:///C:/secrets.txt");
      expect(fileRes.valid).toBe(false);
      expect(fileRes.error).toContain("Forbidden scheme detected");

      const vbsRes = validateRedirectUrl("vbscript:MsgBox(1)");
      expect(vbsRes.valid).toBe(false);
      expect(vbsRes.error).toContain("Forbidden scheme detected");
    });

    it("rejects plain HTTP scheme and enforces HTTPS strictly", () => {
      const res = validateRedirectUrl("http://insecure-site.com/promo");
      expect(res.valid).toBe(false);
      expect(res.error).toContain("must use HTTPS");
    });

    it("rejects missing or invalid host names", () => {
      const res = validateRedirectUrl("https://");
      expect(res.valid).toBe(false);
      expect(res.error).toContain("Malformed redirect URL");
    });

    it("rejects embedded user credentials in URLs", () => {
      const res = validateRedirectUrl("https://user:password@secret.neatify.com");
      expect(res.valid).toBe(false);
      expect(res.error).toContain("Embedded credentials");
    });

    it("rejects completely malformed URL strings", () => {
      const res = validateRedirectUrl("not_a_valid_url");
      expect(res.valid).toBe(false);
      expect(res.error).toContain("Malformed redirect URL");
    });
  });

  // ========================================================
  // 2. Query Parameter Formatting (getPromotionalBanners)
  // ========================================================
  describe("getPromotionalBanners", () => {
    it("calls /promotional-banners with no query params when params are empty", async () => {
      const requestSpy = jest.spyOn(apiClientModule, "request").mockResolvedValueOnce([]);
      const result = await getPromotionalBanners();

      expect(requestSpy).toHaveBeenCalledWith("/promotional-banners", { method: "GET" });
      expect(result).toEqual([]);
    });

    it("appends banner_category=promotional when querying promotional banners", async () => {
      const requestSpy = jest.spyOn(apiClientModule, "request").mockResolvedValueOnce([]);
      await getPromotionalBanners({ banner_category: "promotional" });

      expect(requestSpy).toHaveBeenCalledWith(
        "/promotional-banners?banner_category=promotional",
        { method: "GET" }
      );
    });

    it("appends banner_category=third_party when querying third-party banners", async () => {
      const requestSpy = jest.spyOn(apiClientModule, "request").mockResolvedValueOnce([]);
      await getPromotionalBanners({ banner_category: "third_party" });

      expect(requestSpy).toHaveBeenCalledWith(
        "/promotional-banners?banner_category=third_party",
        { method: "GET" }
      );
    });

    it("combines banner_category, banner_type, and is_active filters", async () => {
      const requestSpy = jest.spyOn(apiClientModule, "request").mockResolvedValueOnce([]);
      await getPromotionalBanners({
        banner_category: "third_party",
        banner_type: "customer_app",
        is_active: true,
      });

      const calledUrl = requestSpy.mock.calls[0][0];
      expect(calledUrl).toContain("/promotional-banners?");
      expect(calledUrl).toContain("banner_category=third_party");
      expect(calledUrl).toContain("banner_type=customer_app");
      expect(calledUrl).toContain("is_active=true");
    });

    it("handles is_active=false explicitly", async () => {
      const requestSpy = jest.spyOn(apiClientModule, "request").mockResolvedValueOnce([]);
      await getPromotionalBanners({ is_active: false });

      expect(requestSpy).toHaveBeenCalledWith(
        "/promotional-banners?is_active=false",
        { method: "GET" }
      );
    });
  });

  // ========================================================
  // 3. Single Banner Lookup (getPromotionalBanner)
  // ========================================================
  describe("getPromotionalBanner", () => {
    it("fetches single banner by ID", async () => {
      const mockBanner = { id: "banner-123", banner_category: "third_party", redirect_url: "https://partner.com" };
      const requestSpy = jest.spyOn(apiClientModule, "request").mockResolvedValueOnce(mockBanner);

      const result = await getPromotionalBanner("banner-123");
      expect(requestSpy).toHaveBeenCalledWith("/promotional-banners/banner-123", { method: "GET" });
      expect(result).toEqual(mockBanner);
    });

    it("throws if bannerId is missing", async () => {
      await expect(getPromotionalBanner("")).rejects.toThrow("bannerId is required");
      await expect(getPromotionalBanner(null)).rejects.toThrow("bannerId is required");
    });
  });

  // ========================================================
  // 4. Create Banner (createPromotionalBanner)
  // ========================================================
  describe("createPromotionalBanner", () => {
    it("creates a third-party banner with redirect_url and optional offer_percentage", async () => {
      const payload = {
        banner_category: "third_party",
        banner_type: "customer_app",
        image_url: "https://storage.neatify.com/promotional_banners/banner_tp.png",
        storage_path: "banner_tp.png",
        redirect_url: "https://partner.neatify.com/deals",
        offer_percentage: 0,
        display_order: 1,
        is_active: true,
      };
      const createdRecord = { id: "new-tp-uuid", ...payload };
      const requestSpy = jest.spyOn(apiClientModule, "request").mockResolvedValueOnce(createdRecord);

      const result = await createPromotionalBanner(payload);
      expect(requestSpy).toHaveBeenCalledWith("/promotional-banners", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      expect(result).toEqual(createdRecord);
    });

    it("creates a promotional banner with offer_percentage and null redirect_url", async () => {
      const payload = {
        banner_category: "promotional",
        banner_type: "website",
        image_url: "https://storage.neatify.com/promotional_banners/banner_promo.png",
        storage_path: "banner_promo.png",
        offer_percentage: 20,
        display_order: 1,
        is_active: true,
      };
      const createdRecord = { id: "new-promo-uuid", ...payload };
      const requestSpy = jest.spyOn(apiClientModule, "request").mockResolvedValueOnce(createdRecord);

      const result = await createPromotionalBanner(payload);
      expect(requestSpy).toHaveBeenCalledWith("/promotional-banners", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      expect(result).toEqual(createdRecord);
    });

    it("throws error if payload is missing", async () => {
      await expect(createPromotionalBanner(null)).rejects.toThrow(
        "bannerData is required to create a promotional banner."
      );
    });
  });

  // ========================================================
  // 5. Update Banner (updatePromotionalBanner)
  // ========================================================
  describe("updatePromotionalBanner", () => {
    it("updates an existing banner with updated redirect_url", async () => {
      const updateData = { redirect_url: "https://partner.neatify.com/new-url" };
      const updatedRecord = { id: "b-1", ...updateData };
      const requestSpy = jest.spyOn(apiClientModule, "request").mockResolvedValueOnce(updatedRecord);

      const result = await updatePromotionalBanner("b-1", updateData);
      expect(requestSpy).toHaveBeenCalledWith("/promotional-banners/b-1", {
        method: "PUT",
        body: JSON.stringify(updateData),
      });
      expect(result).toEqual(updatedRecord);
    });

    it("throws if bannerId is missing", async () => {
      await expect(updatePromotionalBanner(null, {})).rejects.toThrow(
        "bannerId is required to update a promotional banner."
      );
    });
  });

  // ========================================================
  // 6. Delete Banner (deletePromotionalBanner)
  // ========================================================
  describe("deletePromotionalBanner", () => {
    it("deletes banner by ID", async () => {
      const deleteResponse = { status: "success", id: "b-1", message: "Banner deleted" };
      const requestSpy = jest.spyOn(apiClientModule, "request").mockResolvedValueOnce(deleteResponse);

      const result = await deletePromotionalBanner("b-1");
      expect(requestSpy).toHaveBeenCalledWith("/promotional-banners/b-1", {
        method: "DELETE",
      });
      expect(result).toEqual(deleteResponse);
    });

    it("throws if bannerId is missing", async () => {
      await expect(deletePromotionalBanner(null)).rejects.toThrow(
        "bannerId is required to delete a promotional banner."
      );
    });
  });

  // ========================================================
  // 7. Image Upload (uploadPromotionalBanner)
  // ========================================================
  describe("uploadPromotionalBanner", () => {
    it("uploads file using FormData to /promotional-banners/upload", async () => {
      const mockFile = new File(["dummy content"], "test.png", { type: "image/png" });
      const uploadResponse = {
        success: true,
        image_path: "banner_abc_123.png",
        image_url: "https://storage.neatify.com/banner_abc_123.png",
        bucket: "promotional_banners",
      };
      const requestSpy = jest.spyOn(apiClientModule, "request").mockResolvedValueOnce(uploadResponse);

      const result = await uploadPromotionalBanner(mockFile);
      expect(requestSpy).toHaveBeenCalledWith("/promotional-banners/upload", expect.objectContaining({
        method: "POST",
      }));
      expect(result).toEqual(uploadResponse);
    });

    it("throws if file is missing", async () => {
      await expect(uploadPromotionalBanner(null)).rejects.toThrow(
        "A valid image file is required for upload."
      );
    });
  });

  // ========================================================
  // 8. Toggle Active & Reorder
  // ========================================================
  describe("togglePromotionalBannerActive & reorderPromotionalBanners", () => {
    it("toggles active state via PATCH /promotional-banners/:id/toggle-active", async () => {
      const toggleResp = { id: "b-1", is_active: false, message: "Status updated" };
      const requestSpy = jest.spyOn(apiClientModule, "request").mockResolvedValueOnce(toggleResp);

      const result = await togglePromotionalBannerActive("b-1");
      expect(requestSpy).toHaveBeenCalledWith(
        "/promotional-banners/b-1/toggle-active",
        { method: "PATCH" }
      );
      expect(result).toEqual(toggleResp);
    });

    it("reorders banners via PATCH /promotional-banners/reorder", async () => {
      const reorderPayload = { banner_ids: ["b-2", "b-1", "b-3"] };
      const reorderResp = { status: "success", message: "Reordered", updated_count: 3 };
      const requestSpy = jest.spyOn(apiClientModule, "request").mockResolvedValueOnce(reorderResp);

      const result = await reorderPromotionalBanners(reorderPayload);
      expect(requestSpy).toHaveBeenCalledWith("/promotional-banners/reorder", {
        method: "PATCH",
        body: JSON.stringify(reorderPayload),
      });
      expect(result).toEqual(reorderResp);
    });

    it("fetches banner locations via GET /promotional-banners/locations", async () => {
      const mockLocations = [{ id: "loc-1", name: "Downtown" }];
      const requestSpy = jest.spyOn(apiClientModule, "request").mockResolvedValueOnce(mockLocations);

      const result = await getBannerLocations();
      expect(requestSpy).toHaveBeenCalledWith("/promotional-banners/locations", { method: "GET" });
      expect(result).toEqual(mockLocations);
    });
  });

  // ========================================================
  // 9. Destination 'Both' Flow Simulation (Storage Safety)
  // ========================================================
  describe("Destination 'Both' Creation Flow Simulation", () => {
    it("simulates creating separate records for customer_app and website with distinct storage paths", async () => {
      const mockFile = new File(["dummy"], "banner.png", { type: "image/png" });

      // First upload for customer_app
      const upload1 = {
        image_path: "banner_cust_uuid1_ts1.png",
        image_url: "https://storage.neatify.com/banner_cust_uuid1_ts1.png",
      };
      // Second upload for website (must be independent so deletion doesn't cross-delete)
      const upload2 = {
        image_path: "banner_web_uuid2_ts2.png",
        image_url: "https://storage.neatify.com/banner_web_uuid2_ts2.png",
      };

      const requestSpy = jest.spyOn(apiClientModule, "request")
        .mockResolvedValueOnce(upload1)
        .mockResolvedValueOnce(upload2)
        .mockResolvedValueOnce({ id: "rec-app", banner_type: "customer_app", storage_path: upload1.image_path })
        .mockResolvedValueOnce({ id: "rec-web", banner_type: "website", storage_path: upload2.image_path });

      // Step A: Upload 1
      const resUp1 = await uploadPromotionalBanner(mockFile);
      // Step B: Upload 2
      const resUp2 = await uploadPromotionalBanner(mockFile);

      // Verify uploads generated different storage paths
      expect(resUp1.image_path).not.toEqual(resUp2.image_path);

      // Step C: Create customer_app banner
      const custBanner = await createPromotionalBanner({
        banner_category: "third_party",
        banner_type: "customer_app",
        storage_path: resUp1.image_path,
        image_url: resUp1.image_url,
        redirect_url: "https://partner.com",
      });

      // Step D: Create website banner
      const webBanner = await createPromotionalBanner({
        banner_category: "third_party",
        banner_type: "website",
        storage_path: resUp2.image_path,
        image_url: resUp2.image_url,
        redirect_url: "https://partner.com",
      });

      expect(custBanner.banner_type).toBe("customer_app");
      expect(webBanner.banner_type).toBe("website");
      expect(custBanner.storage_path).not.toEqual(webBanner.storage_path);
      expect(requestSpy).toHaveBeenCalledTimes(4);
    });
  });

  // ========================================================
  // 10. Module Default Export Integrity
  // ========================================================
  describe("Default export integrity", () => {
    it("exports all expected methods on promotionalBannersApi default object", () => {
      expect(typeof promotionalBannersApi.getPromotionalBanners).toBe("function");
      expect(typeof promotionalBannersApi.getPromotionalBanner).toBe("function");
      expect(typeof promotionalBannersApi.createPromotionalBanner).toBe("function");
      expect(typeof promotionalBannersApi.updatePromotionalBanner).toBe("function");
      expect(typeof promotionalBannersApi.deletePromotionalBanner).toBe("function");
      expect(typeof promotionalBannersApi.uploadPromotionalBanner).toBe("function");
      expect(typeof promotionalBannersApi.togglePromotionalBannerActive).toBe("function");
      expect(typeof promotionalBannersApi.reorderPromotionalBanners).toBe("function");
      expect(typeof promotionalBannersApi.getBannerLocations).toBe("function");
      expect(typeof promotionalBannersApi.validateRedirectUrl).toBe("function");
    });
  });
});
