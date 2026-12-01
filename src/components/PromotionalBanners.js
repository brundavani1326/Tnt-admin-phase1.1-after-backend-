import React, { useState, useEffect, useRef } from "react";
import promotionalBannersApi, { validateRedirectUrl } from "../api/promotionalBannersApi";
import { getServices } from "../api/catalogApi";
import Loader from "./Loader";
import "./PromotionalBanners.css";

const DESTINATION_LABELS = {
  customer_app: "Customer App",
  website: "Website",
  partner_app: "Partner App",
  both: "Both (Customer App & Website)",
};

function formatDestinationLabel(bannerType) {
  if (!bannerType) return "Not Set";
  return DESTINATION_LABELS[bannerType] || bannerType;
}

function PromotionalBanners({ triggerAlert, triggerConfirm }) {
  const [activeTab, setActiveTab] = useState("promotional"); // "promotional" | "third_party"
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  // Form states
  const [editingBannerId, setEditingBannerId] = useState(null);
  const [editingBanner, setEditingBanner] = useState(null);
  const [file, setFile] = useState(null);
  const [filePreview, setFilePreview] = useState(null);
  const [imageMeta, setImageMeta] = useState(null);
  const [priority, setPriority] = useState("");
  const [isActive, setIsActive] = useState("true");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Condition states
  const [customerType, setCustomerType] = useState("everyone");
  const [bookingCondition, setBookingCondition] = useState("all");
  const [pincodeScope, setPincodeScope] = useState("all");
  const [serviceScope, setServiceScope] = useState("all");
  const [offerPercentage, setOfferPercentage] = useState("");
  const [bannerType, setBannerType] = useState("");
  const [redirectUrl, setRedirectUrl] = useState("");

  const [hubLocations, setHubLocations] = useState([]);
  const [servicesList, setServicesList] = useState([]);

  const [selectedLocations, setSelectedLocations] = useState([]);
  const [selectedServices, setSelectedServices] = useState([]);
  const [filePreviewUrl, setFilePreviewUrl] = useState("");

  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!file || typeof URL === "undefined" || typeof URL.createObjectURL !== "function") {
      setFilePreviewUrl("");
      return undefined;
    }
    const objectUrl = URL.createObjectURL(file);
    setFilePreviewUrl(objectUrl);
    return () => {
      if (typeof URL.revokeObjectURL === "function") {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [file]);

  useEffect(() => {
    fetchDependencies();
    fetchBanners(activeTab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchDependencies = async () => {
    try {
      const [hubs, servs] = await Promise.all([
        promotionalBannersApi.getBannerLocations(),
        getServices(),
      ]);
      if (hubs) setHubLocations(hubs);
      if (servs) setServicesList(servs);
    } catch (e) {
      console.error("Error fetching promotional banner dependencies:", e);
    }
  };

  const fetchBanners = async (category = activeTab) => {
    setLoading(true);
    try {
      const data = await promotionalBannersApi.getPromotionalBanners({ banner_category: category });
      setBanners(data || []);
    } catch (err) {
      console.error("Error fetching promotional banners:", err);
      triggerAlert(err.message || "Failed to load promotional banners", "Fetch Error", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleSubTabChange = (newTab) => {
    if (newTab === activeTab) return;
    resetForm();
    setActiveTab(newTab);
    fetchBanners(newTab);
  };

  // Filter banners in-memory to guarantee 100% strict separation between categories
  const currentBanners = banners.filter(
    (b) => (b.banner_category || "promotional") === activeTab
  );

  const shiftPriorities = async (targetPriority, direction = "up", excludeId = null) => {
    const targetP = parseInt(targetPriority, 10);
    if (isNaN(targetP)) return true;

    const filtered = currentBanners
      .filter(b => (!excludeId || b.id !== excludeId) && (parseInt(b.display_order, 10) || 0) >= targetP)
      .sort((a, b) => (parseInt(a.display_order, 10) || 0) - (parseInt(b.display_order, 10) || 0));

    if (filtered.length === 0) return true;

    const reorderItems = filtered.map(item => ({
      id: item.id,
      display_order: direction === "up"
        ? (parseInt(item.display_order, 10) || 0) + 1
        : Math.max(1, (parseInt(item.display_order, 10) || 0) - 1),
    }));

    try {
      await promotionalBannersApi.reorderPromotionalBanners({ items: reorderItems });
      return true;
    } catch (err) {
      console.warn("Priority shift notice:", err);
      return false;
    }
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files && e.target.files[0];
    if (!selectedFile) {
      setFile(null);
      setFilePreview(null);
      setImageMeta(null);
      return;
    }

    setFile(selectedFile);
    const objectUrl = URL.createObjectURL(selectedFile);
    setFilePreview(objectUrl);

    // Read natural image dimensions and calculate actual aspect ratio
    const img = new window.Image();
    img.onload = () => {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      const actualRatio = height > 0 ? width / height : 1;
      setImageMeta({
        width,
        height,
        ratio: actualRatio,
        ratioDisplay: actualRatio.toFixed(2) + ":1",
        sizeMB: (selectedFile.size / (1024 * 1024)).toFixed(2),
      });
    };
    img.src = objectUrl;
  };

  const resetForm = () => {
    setEditingBannerId(null);
    setEditingBanner(null);
    setFile(null);
    setFilePreview(null);
    setImageMeta(null);
    setPriority("");
    setIsActive("true");
    setStartDate("");
    setEndDate("");
    setCustomerType("everyone");
    setBookingCondition("all");
    setPincodeScope("all");
    setServiceScope("all");
    setOfferPercentage("");
    setBannerType("");
    setRedirectUrl("");
    setSelectedLocations([]);
    setSelectedServices([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleEditClick = (banner) => {
    const bannerCategory = banner.banner_category || "promotional";
    if (bannerCategory !== activeTab) {
      setActiveTab(bannerCategory);
    }
    setEditingBannerId(banner.id);
    setEditingBanner(banner);
    setFile(null);
    setFilePreview(banner.image_url || null);
    setImageMeta(null);
    setPriority(banner.display_order ? banner.display_order.toString() : "");
    setIsActive(banner.is_active ? "true" : "false");
    setStartDate(banner.start_date ? banner.start_date.substring(0, 16) : "");
    setEndDate(banner.end_date ? banner.end_date.substring(0, 16) : "");
    setCustomerType(banner.customer_type || "everyone");
    setBookingCondition(banner.booking_condition || "all");
    setPincodeScope(banner.pincode_scope || "all");
    setServiceScope(banner.service_scope || "all");
    setOfferPercentage(
      banner.offer_percentage !== null && banner.offer_percentage !== undefined
        ? banner.offer_percentage.toString()
        : ""
    );
    setBannerType(banner.banner_type || "");
    setRedirectUrl(banner.redirect_url || "");
    setSelectedLocations(banner.location_ids || banner.promotional_banner_locations?.map(l => l.location_id) || []);
    setSelectedServices(banner.service_ids || banner.promotional_banner_services?.map(s => s.service_id) || []);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleTestLink = () => {
    if (!redirectUrl || !redirectUrl.trim()) {
      triggerAlert("Please enter a Redirect URL first to test.", "Required", "info");
      return;
    }
    const validation = validateRedirectUrl(redirectUrl, false);
    if (!validation.valid) {
      triggerAlert(validation.error, "Invalid URL", "error");
      return;
    }
    // Safe link opening
    window.open(validation.cleanUrl, "_blank", "noopener,noreferrer");
  };

  const handleUpload = async () => {
    if (!file && !editingBannerId) {
      triggerAlert("Please select an image file first.", "Required", "info");
      return;
    }

    // Condition validations
    if (customerType === "new" && bookingCondition === "booked_before") {
      triggerAlert("New Customers cannot have 'Booked Before' condition.", "Validation Error", "error");
      return;
    }
    if (customerType === "existing" && bookingCondition === "first_booking") {
      triggerAlert("Existing Customers cannot have 'First Booking' condition.", "Validation Error", "error");
      return;
    }
    if (pincodeScope === "selected" && selectedLocations.length === 0) {
      triggerAlert("Please select at least one location.", "Validation Error", "error");
      return;
    }
    if (serviceScope === "selected" && selectedServices.length === 0) {
      triggerAlert("Please select at least one service.", "Validation Error", "error");
      return;
    }

    if (!bannerType) {
      triggerAlert("Please select a Banner Type / Destination.", "Validation Error", "error");
      return;
    }

    // Category-specific validations
    const isThirdParty = activeTab === "third_party";

    // 1. Offer Percentage validation
    let parsedOffer = 0;
    if (isThirdParty) {
      if (offerPercentage !== "" && offerPercentage !== null && offerPercentage !== undefined) {
        parsedOffer = Number(offerPercentage);
        if (isNaN(parsedOffer) || parsedOffer < 0 || parsedOffer > 100) {
          triggerAlert("Please enter a valid Offer Percentage between 0 and 100.", "Validation Error", "error");
          return;
        }
      } else {
        parsedOffer = 0;
      }
    } else {
      if (!offerPercentage || isNaN(offerPercentage) || Number(offerPercentage) < 1 || Number(offerPercentage) > 100) {
        triggerAlert("Please enter a valid Offer Percentage between 1 and 100.", "Validation Error", "error");
        return;
      }
      parsedOffer = Number(offerPercentage);
    }

    // 2. Redirect URL validation
    const urlValidation = validateRedirectUrl(redirectUrl, isThirdParty);
    if (!urlValidation.valid) {
      triggerAlert(urlValidation.error, "Validation Error", "error");
      return;
    }
    const cleanUrl = urlValidation.cleanUrl || null;

    setUploading(true);
    try {
      let targetPriority = priority ? parseInt(priority, 10) : undefined;

      // Shift priorities only if priority explicitly changed or new banner with explicit priority
      if (targetPriority !== undefined && !isNaN(targetPriority)) {
        if (!editingBannerId || (editingBannerId && targetPriority !== editingBanner.display_order)) {
          await shiftPriorities(targetPriority, "up", editingBannerId);
        }
      }

      const effectiveCategory = editingBannerId
        ? (editingBanner?.banner_category || activeTab)
        : activeTab;

      // Handle Destination "Both" during Creation
      if (bannerType === "both" && !editingBannerId) {
        let img1 = null;
        let path1 = null;
        let img2 = null;
        let path2 = null;

        // Upload distinct image objects for customer_app and website to ensure
        // deleting or cleaning up one destination never breaks the other
        if (file) {
          const res1 = await promotionalBannersApi.uploadPromotionalBanner(file);
          if (!res1 || (!res1.image_path && !res1.image_url)) {
            throw new Error("Failed to upload banner image for Customer App.");
          }
          img1 = res1.image_url;
          path1 = res1.image_path;

          const res2 = await promotionalBannersApi.uploadPromotionalBanner(file);
          if (!res2 || (!res2.image_path && !res2.image_url)) {
            throw new Error("Failed to upload banner image for Website.");
          }
          img2 = res2.image_url;
          path2 = res2.image_path;
        }

        const sharedBase = {
          display_order: isNaN(targetPriority) ? undefined : targetPriority,
          is_active: isActive === "true",
          start_date: startDate ? new Date(startDate).toISOString() : null,
          end_date: endDate ? new Date(endDate).toISOString() : null,
          customer_type: customerType,
          booking_condition: bookingCondition,
          location_scope: pincodeScope,
          pincode_scope: pincodeScope,
          service_scope: serviceScope,
          offer_percentage: parsedOffer,
          banner_category: effectiveCategory,
          redirect_url: cleanUrl,
          location_ids: pincodeScope === "selected" ? selectedLocations : [],
          service_ids: serviceScope === "selected" ? selectedServices : [],
        };

        // Create Customer App banner
        await promotionalBannersApi.createPromotionalBanner({
          ...sharedBase,
          banner_type: "customer_app",
          image_url: img1 || "",
          storage_path: path1 || "",
        });

        // Create Website banner
        await promotionalBannersApi.createPromotionalBanner({
          ...sharedBase,
          banner_type: "website",
          image_url: img2 || "",
          storage_path: path2 || "",
        });

        triggerAlert(
          "Both Customer App and Website banners uploaded successfully ✅",
          "Success",
          "success"
        );
      } else {
        // Single banner creation or update
        let imageUrl = editingBanner?.image_url;
        let storagePath = editingBanner?.storage_path;

        if (file) {
          const uploadRes = await promotionalBannersApi.uploadPromotionalBanner(file);
          if (!uploadRes || (!uploadRes.image_path && !uploadRes.image_url)) {
            throw new Error("Failed to upload banner image to server.");
          }
          imageUrl = uploadRes.image_url;
          storagePath = uploadRes.image_path;
        }

        const payload = {
          image_url: imageUrl || "",
          storage_path: storagePath || "",
          display_order: isNaN(targetPriority) ? undefined : targetPriority,
          is_active: isActive === "true",
          start_date: startDate ? new Date(startDate).toISOString() : null,
          end_date: endDate ? new Date(endDate).toISOString() : null,
          customer_type: customerType,
          booking_condition: bookingCondition,
          location_scope: pincodeScope,
          pincode_scope: pincodeScope,
          service_scope: serviceScope,
          offer_percentage: parsedOffer,
          banner_type: bannerType,
          banner_category: effectiveCategory,
          redirect_url: cleanUrl,
          location_ids: pincodeScope === "selected" ? selectedLocations : [],
          service_ids: serviceScope === "selected" ? selectedServices : [],
        };

        if (editingBannerId) {
          await promotionalBannersApi.updatePromotionalBanner(editingBannerId, payload);
        } else {
          await promotionalBannersApi.createPromotionalBanner(payload);
        }

        triggerAlert(
          editingBannerId ? "Banner updated successfully ✅" : "Banner uploaded successfully ✅",
          "Success",
          "success"
        );
      }

      resetForm();
      fetchBanners(activeTab);
    } catch (err) {
      console.error("Promotional banner save error:", err);
      triggerAlert(err.message || "Failed to save banner", "Error", "error");
      fetchBanners(activeTab);
    } finally {
      setUploading(false);
    }
  };

  const toggleActive = async (banner) => {
    try {
      await promotionalBannersApi.togglePromotionalBannerActive(banner.id);
      fetchBanners(activeTab);
    } catch (err) {
      console.error("Toggle active error:", err);
      triggerAlert(err.message || "Toggle Failed", "Toggle Failed", "error");
      fetchBanners(activeTab);
    }
  };

  const handleDelete = (banner) => {
    triggerConfirm(
      `Delete this ${banner.banner_category === "third_party" ? "third-party" : "promotional"} banner?`,
      async () => {
        try {
          await promotionalBannersApi.deletePromotionalBanner(banner.id);

          // Re-index remaining banners within current subtab
          const remaining = currentBanners
            .filter(b => b.id !== banner.id)
            .sort((a, b) => (parseInt(a.display_order, 10) || 0) - (parseInt(b.display_order, 10) || 0));

          if (remaining.length > 0) {
            const reorderItems = remaining.map((b, idx) => ({ id: b.id, display_order: idx + 1 }));
            try {
              await promotionalBannersApi.reorderPromotionalBanners({ items: reorderItems });
            } catch (reorderErr) {
              console.warn("Priority reorder notice after delete:", reorderErr);
            }
          }

          fetchBanners(activeTab);
          triggerAlert("Banner deleted", "Deleted", "success");
        } catch (err) {
          console.error("Delete promotional banner error:", err);
          triggerAlert(err.message || "Failed to delete banner", "Error", "error");
          fetchBanners(activeTab);
        }
      },
      "Confirm Delete"
    );
  };

  const handleToggleLocation = (locId) => {
    setSelectedLocations(prev =>
      prev.includes(locId) ? prev.filter(id => id !== locId) : [...prev, locId]
    );
  };

  const handleToggleService = (srvId) => {
    setSelectedServices(prev =>
      prev.includes(srvId) ? prev.filter(id => id !== srvId) : [...prev, srvId]
    );
  };

  const previewImageSrc = filePreviewUrl || editingBanner?.image_url || "";

  return (

    <div style={{ maxWidth: "900px", margin: "0 auto", padding: "20px" }}>
      {loading || uploading ? (
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "400px" }}>
          <Loader />
        </div>
      ) : (
        <>
          <h2 style={{ fontSize: "24px", fontWeight: "bold", marginBottom: "20px", color: "#1e293b" }}>
            Promotional Banners
          </h2>

          {/* ADD/EDIT NEW BANNER */}
          <div style={{ backgroundColor: "#f8fafc", padding: "20px", borderRadius: "12px", border: "1px solid #e2e8f0", marginBottom: "30px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "15px" }}>
              <h3 style={{ fontSize: "16px", fontWeight: "600", color: "#334155", margin: 0 }}>
                {editingBannerId ? "Edit Banner" : "Add New Banner"}
              </h3>
              {editingBannerId && (
                <button onClick={resetForm} style={{ fontSize: "12px", padding: "4px 8px", borderRadius: "4px", cursor: "pointer" }}>
                  Cancel Edit
                </button>
              )}
            </div>

            {/* ASPECT RATIO GUIDANCE BANNER */}
            <div style={{
              backgroundColor: "#eff6ff",
              border: "1px solid #bfdbfe",
              borderRadius: "8px",
              padding: "12px 16px",
              marginBottom: "16px",
              fontSize: "13px",
              color: "#1e40af",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "10px"
            }}>
              <div>
                <span style={{ fontWeight: "700", marginRight: "6px" }}>📐 Recommended Dimensions:</span>
                {bannerType === "website" ? (
                  <span><strong>3:1 Aspect Ratio</strong> (Recommended: <strong>1500 × 500 px</strong> for Desktop Website)</span>
                ) : bannerType === "partner_app" ? (
                  <span><strong>1:1 Aspect Ratio</strong> (Recommended: <strong>1024 × 1024 px</strong> for Partner App)</span>
                ) : (
                  <span><strong>2.5:1 Aspect Ratio</strong> (Recommended: <strong>1600 × 640 px</strong> or <strong>1500 × 600 px</strong> for Customer Mobile App)</span>
                )}
              </div>
              <span style={{ fontSize: "11px", backgroundColor: "#dbeafe", color: "#1d4ed8", padding: "3px 8px", borderRadius: "12px", fontWeight: "600" }}>
                Auto-Fit Safe
              </span>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "15px", alignItems: "start", marginBottom: "20px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#64748b", marginBottom: "5px" }}>
                  Image File (Full Design) {editingBannerId && "(Leave empty to keep existing)"}
                </label>
                <input
                  type="file"
                  accept="image/*"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  style={{ width: "100%", padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1", backgroundColor: "#ffffff", fontSize: "14px", boxSizing: "border-box" }}
                />

                {/* LIVE PREVIEW & ASPECT RATIO ANALYZER */}
                {filePreview && (
                  <div style={{ marginTop: "12px", padding: "10px", backgroundColor: "#ffffff", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                      <span style={{ fontSize: "11px", fontWeight: "700", color: "#475569" }}>
                        Preview (App Auto-Fit)
                      </span>
                      {imageMeta ? (
                        Math.abs(imageMeta.ratio - 2.5) < 0.25 ? (
                          <span style={{ fontSize: "10px", fontWeight: "700", color: "#15803d", backgroundColor: "#dcfce7", padding: "2px 6px", borderRadius: "4px" }}>
                            ✅ Optimal 2.5:1 ({imageMeta.width}×{imageMeta.height})
                          </span>
                        ) : (
                          <span style={{ fontSize: "10px", fontWeight: "700", color: "#b45309", backgroundColor: "#fef3c7", padding: "2px 6px", borderRadius: "4px" }}>
                            ⚠️ {imageMeta.ratioDisplay} (Recommended ~2.5:1)
                          </span>
                        )
                      ) : null}
                    </div>

                    {/* Mobile Card Mockup with 2.48:1 Container */}
                    <div style={{
                      width: "100%",
                      aspectRatio: bannerType === "website" ? "3 / 1" : "2.48 / 1",
                      borderRadius: "8px",
                      overflow: "hidden",
                      backgroundColor: "#f1f5f9",
                      border: "1px solid #cbd5e1",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      position: "relative"
                    }}>
                      <img
                        src={filePreview}
                        alt="Banner Preview"
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          display: "block"
                        }}
                      />
                    </div>
                    <p style={{ fontSize: "10px", color: "#94a3b8", marginTop: "4px", margin: "4px 0 0 0" }}>
                      * The customer app renders this in a wide 2.5:1 banner frame for edge-to-edge clarity.
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#64748b", marginBottom: "5px" }}>
                  Display Order / Priority (Leave blank to add to end)
                </label>
                <input
                  type="number"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  placeholder="e.g. 1"
                  style={{ width: "100%", padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1", backgroundColor: "#ffffff", fontSize: "14px", boxSizing: "border-box" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#64748b", marginBottom: "5px" }}>Start Date (Optional)</label>
                <input type="datetime-local" value={startDate} onChange={(e) => setStartDate(e.target.value)} style={{ width: "100%", padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1", backgroundColor: "#ffffff", fontSize: "14px", boxSizing: "border-box" }} />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#64748b", marginBottom: "5px" }}>End Date (Optional)</label>
                <input type="datetime-local" value={endDate} onChange={(e) => setEndDate(e.target.value)} style={{ width: "100%", padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1", backgroundColor: "#ffffff", fontSize: "14px", boxSizing: "border-box" }} />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#64748b", marginBottom: "5px" }}>Status</label>
                <select value={isActive} onChange={(e) => setIsActive(e.target.value)} style={{ width: "100%", padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1", backgroundColor: "#ffffff", fontSize: "14px", fontWeight: "500", boxSizing: "border-box" }}>
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </select>
              </div>
            </div>

=======
    <div className="promobanners-page">
      <div className="promobanners-container">
        <div className="promobanners-card">
          <div className="promobanners-header">
            <div>
              <h2>
                {activeTab === "third_party" ? "Third-Party Banners" : "Promotional Banners"}
              </h2>
              <p>
                {activeTab === "third_party"
                  ? "Manage partner promotional banners and external HTTPS redirect links"
                  : "Manage promotional discount banners across Customer App, Website, and Partner App"}
              </p>
            </div>
            <div className="promobanners-header-meta">
              <span className="promobanners-count-pill">
                {currentBanners.length} {currentBanners.length === 1 ? "Banner" : "Banners"}
              </span>
            </div>
          </div>

          {/* SUBTABS HEADER */}
          <div className="promobanners-tabs">
            <button
              type="button"
              className={activeTab === "promotional" ? "selected" : ""}
              onClick={() => handleSubTabChange("promotional")}
            >
              Promotional Banners
            </button>
            <button
              type="button"
              className={activeTab === "third_party" ? "selected" : ""}
              onClick={() => handleSubTabChange("third_party")}
            >
              Third-Party Banners
            </button>
          </div>

          {loading || uploading ? (
            <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "360px" }}>
              <Loader />
            </div>
          ) : (
            <div className="promobanners-form-panel">
              <div className="promobanners-form-header">
                <h3>
                  {editingBannerId
                    ? (activeTab === "third_party" ? "Edit Third-Party Banner" : "Edit Promotional Banner")
                    : (activeTab === "third_party" ? "Add New Third-Party Banner" : "Add New Promotional Banner")}
                </h3>
                {editingBannerId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="promobanners-cancel-btn"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="promobanners-grid">
                {/* IMAGE UPLOAD AREA */}
                <div className="promobanners-field promobanners-field--full">
                  <label htmlFor="promo-banner-file">
                    Image File (Full Design) {editingBannerId && "(Leave empty to keep existing)"}
                  </label>
                  <div className="promobanners-upload-box">
                    <div className="promobanners-upload-controls">
                      <input
                        id="promo-banner-file"
                        type="file"
                        accept="image/*"
                        ref={fileInputRef}
                        onChange={(e) => setFile(e.target.files[0])}
                        className="promobanners-file-input"
                      />
                      <span className="promobanners-hint" style={{ marginTop: 0 }}>
                        {file
                          ? `Selected file: ${file.name}`
                          : "Accepted formats: JPEG, PNG, WEBP (max 5 MB). Recommended 16:9 banner ratio."}
                      </span>
                    </div>
                    <div className="promobanners-preview-frame">
                      {previewImageSrc ? (
                        <img
                          src={previewImageSrc}
                          alt="Banner preview"
                          onError={(e) => (e.target.style.display = "none")}
                        />
                      ) : (
                        <span className="promobanners-preview-placeholder">
                          Banner Preview
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* DESTINATION & STATUS */}
                <div className="promobanners-field">
                  <label htmlFor="promo-banner-type">Destination / Banner Type</label>
                  <select
                    id="promo-banner-type"
                    className="promobanners-select"
                    value={bannerType}
                    onChange={(e) => setBannerType(e.target.value)}
                  >
                    <option value="">Select Destination</option>
                    <option value="customer_app">Customer App</option>
                    <option value="website">Website</option>
                    {!editingBannerId && (
                      <option value="both">Both (Customer App & Website)</option>
                    )}
                    <option value="partner_app">Partner App</option>
                  </select>
                </div>

                <div className="promobanners-field">
                  <label htmlFor="promo-banner-status">Status</label>
                  <select
                    id="promo-banner-status"
                    className="promobanners-select"
                    value={isActive}
                    onChange={(e) => setIsActive(e.target.value)}
                  >
                    <option value="true">Active</option>
                    <option value="false">Inactive</option>
                  </select>
                </div>

                {/* PRIORITY & OFFER PERCENTAGE */}
                <div className="promobanners-field">
                  <label htmlFor="promo-banner-priority">
                    Display Order / Priority (Leave blank to add to end)
                  </label>
                  <input
                    id="promo-banner-priority"
                    type="number"
                    className="promobanners-input"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    placeholder="e.g. 1"
                  />
                </div>

                <div className="promobanners-field">
                  <label htmlFor="promo-banner-offer">
                    Offer Percentage (%) {activeTab === "third_party" ? "(Optional, default 0)" : ""}
                  </label>
                  <input
                    id="promo-banner-offer"
                    type="number"
                    className="promobanners-input"
                    value={offerPercentage}
                    onChange={(e) => setOfferPercentage(e.target.value)}
                    placeholder={activeTab === "third_party" ? "e.g. 0" : "e.g. 40"}
                    min={activeTab === "third_party" ? "0" : "1"}
                    max="100"
                  />
                </div>

                {/* SCHEDULE DATES */}
                <div className="promobanners-field">
                  <label htmlFor="promo-banner-start">Start Date (Optional)</label>
                  <input
                    id="promo-banner-start"
                    type="datetime-local"
                    className="promobanners-input"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>

                <div className="promobanners-field">
                  <label htmlFor="promo-banner-end">End Date (Optional)</label>
                  <input
                    id="promo-banner-end"
                    type="datetime-local"
                    className="promobanners-input"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </div>

                {/* REDIRECT URL */}
                <div className="promobanners-field promobanners-field--full">
                  <label htmlFor="promo-banner-redirect-url">
                    Redirect URL {activeTab === "third_party" ? "(Required for Third-Party)" : "(Optional)"}
                  </label>
                  <div className="promobanners-url-row">
                    <input
                      id="promo-banner-redirect-url"
                      type="url"
                      className="promobanners-input"
                      value={redirectUrl}
                      onChange={(e) => setRedirectUrl(e.target.value)}
                      placeholder="https://example.com or https://wa.me/919876543210"
                    />
                    <button
                      type="button"
                      onClick={handleTestLink}
                      className="promobanners-test-link-btn"
                    >
                      🔗 Test Link
                    </button>
                  </div>
                  <span className="promobanners-hint">
                    Must be a valid HTTPS URL (e.g. WhatsApp, Instagram, or external site). Never auto-opens.
                  </span>
                </div>
              </div>

              {/* CONDITIONS SECTION */}
              <div className="promobanners-section-divider">
                <h4 className="promobanners-section-title">Display Conditions</h4>

                <div className="promobanners-grid">
                  <div className="promobanners-field">
                    <label htmlFor="promo-customer-type">Customer Type</label>
                    <select
                      id="promo-customer-type"
                      className="promobanners-select"
                      value={customerType}
                      onChange={(e) => setCustomerType(e.target.value)}
                    >
                      <option value="everyone">Everyone</option>
                      <option value="new">New Customers</option>
                      <option value="existing">Existing Customers</option>
                    </select>
                  </div>

                  <div className="promobanners-field">
                    <label htmlFor="promo-booking-condition">Booking Condition</label>
                    <select
                      id="promo-booking-condition"
                      className="promobanners-select"
                      value={bookingCondition}
                      onChange={(e) => setBookingCondition(e.target.value)}
                    >
                      <option value="all">No Booking Restriction</option>
                      <option value="first_booking">First Booking Only</option>
                      <option value="booked_before">Customers Who Have Booked Before</option>
                    </select>
                  </div>

                  <div className="promobanners-field">
                    <label htmlFor="promo-location-scope">Location</label>
                    <select
                      id="promo-location-scope"
                      className="promobanners-select"
                      value={pincodeScope}
                      onChange={(e) => setPincodeScope(e.target.value)}
                    >
                      <option value="all">All Locations</option>
                      <option value="selected">Selected Locations</option>
                    </select>

                    {pincodeScope === "selected" && (
                      <div className="promobanners-checklist">
                        {hubLocations.map((loc) => (
                          <div key={loc.id} className="promobanners-check-item">
                            <input
                              type="checkbox"
                              id={`loc-${loc.id}`}
                              checked={selectedLocations.includes(loc.id)}
                              onChange={() => handleToggleLocation(loc.id)}
                            />
                            <label htmlFor={`loc-${loc.id}`}>
                              {loc.hub_name || loc.name} {loc.pincode ? `(${loc.pincode})` : ""}
                            </label>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="promobanners-field">
                    <label htmlFor="promo-service-scope">Service Applicability</label>
                    <select
                      id="promo-service-scope"
                      className="promobanners-select"
                      value={serviceScope}
                      onChange={(e) => setServiceScope(e.target.value)}
                    >
                      <option value="all">All Services</option>
                      <option value="selected">Selected Services</option>
                    </select>

                    {serviceScope === "selected" && (
                      <div className="promobanners-checklist">
                        {servicesList.map((srv) => (
                          <div key={srv.id} className="promobanners-check-item">
                            <input
                              type="checkbox"
                              id={`srv-${srv.id}`}
                              checked={selectedServices.includes(srv.id)}
                              onChange={() => handleToggleService(srv.id)}
                            />
                            <label htmlFor={`srv-${srv.id}`}>
                              {srv.title || srv.service_name}
                            </label>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="promobanners-form-footer">
                <span className="promobanners-form-note">
                  {editingBannerId
                    ? "Editing existing banner configuration"
                    : activeTab === "third_party"
                    ? "Requires valid banner image, destination, and HTTPS redirect URL"
                    : "Requires valid banner image, destination, and offer percentage"}
                </span>
                <button
                  type="button"
                  onClick={handleUpload}
                  disabled={uploading}
                  className="promobanners-submit-btn"
                >
                  {editingBannerId ? "Update Banner" : "Upload Banner"}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* LIST BANNERS */}
        {!(loading || uploading) && (
          <div className="promobanners-card">
            <div className="promobanners-list-header">
              <h3>
                {activeTab === "third_party"
                  ? "Uploaded Third-Party Banners"
                  : "Uploaded Promotional Banners"}
              </h3>
              <span className="promobanners-count-pill">
                Total: {currentBanners.length}
              </span>
            </div>

            {currentBanners.length === 0 ? (
              <div className="promobanners-empty">
                {activeTab === "third_party"
                  ? "No third-party banners uploaded yet."
                  : "No promotional banners uploaded yet."}
              </div>
            ) : (
              <div className="promobanners-table-wrapper">
                <table className="promobanners-table">
                  <thead>
                    <tr>
                      <th>Priority</th>
                      <th>Preview</th>
                      <th>Category &amp; Destination</th>
                      <th>Offer / Redirect URL</th>
                      <th>Targeting &amp; Schedule</th>
                      <th>Status</th>
                      <th style={{ textAlign: "right" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentBanners.map((banner) => (
                      <tr key={banner.id}>
                        <td>
                          <span className="promobanners-priority-badge">
                            {banner.display_order}
                          </span>
                        </td>

                        <td>
                          <div className="promobanners-thumb">
                            <img
                              src={banner.image_url}
                              alt="Banner"
                              onError={(e) => (e.target.style.display = "none")}
                            />
                          </div>
                        </td>

                        <td>
                          <div className="promobanners-badge-stack">
                            <span
                              className={`promobanners-pill ${
                                banner.banner_category === "third_party"
                                  ? "promobanners-pill--third-party"
                                  : "promobanners-pill--promo"
                              }`}
                            >
                              {banner.banner_category === "third_party"
                                ? "Third-Party"
                                : "Promotional"}
                            </span>
                            <span className="promobanners-pill promobanners-pill--dest">
                              {formatDestinationLabel(banner.banner_type)}
                            </span>
                          </div>
                        </td>

                        <td>
                          <div className="promobanners-badge-stack">
                            {banner.offer_percentage !== null &&
                              banner.offer_percentage !== undefined &&
                              banner.offer_percentage > 0 && (
                                <span className="promobanners-pill promobanners-pill--offer">
                                  {banner.offer_percentage}% OFF
                                </span>
                              )}
                            {banner.redirect_url && (
                              <a
                                href={banner.redirect_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="promobanners-redirect-link"
                                title={banner.redirect_url}
                              >
                                {banner.redirect_url}
                              </a>
                            )}
                            {!(
                              banner.offer_percentage !== null &&
                              banner.offer_percentage !== undefined &&
                              banner.offer_percentage > 0
                            ) &&
                              !banner.redirect_url && (
                                <span style={{ color: "#94a3b8" }}>—</span>
                              )}
                          </div>
                        </td>

                        <td>
                          <div className="promobanners-meta-tags">
                            <span className="promobanners-meta-tag">
                              User: {banner.customer_type}
                            </span>
                            <span className="promobanners-meta-tag">
                              Booking: {banner.booking_condition}
                            </span>
                            <span className="promobanners-meta-tag">
                              Loc: {banner.pincode_scope}{" "}
                              {banner.pincode_scope === "selected" && "(...)"}
                            </span>
                            <span className="promobanners-meta-tag">
                              Srv: {banner.service_scope}{" "}
                              {banner.service_scope === "selected" && "(...)"}
                            </span>
                          </div>
                          {(banner.start_date || banner.end_date) && (
                            <div className="promobanners-schedule">
                              {banner.start_date && (
                                <span>
                                  Start: {new Date(banner.start_date).toLocaleString()}
                                </span>
                              )}
                              {banner.end_date && (
                                <span>
                                  End: {new Date(banner.end_date).toLocaleString()}
                                </span>
                              )}
                            </div>
                          )}
                        </td>

                        <td>
                          <span
                            className={`promobanners-pill ${
                              banner.is_active
                                ? "promobanners-pill--active"
                                : "promobanners-pill--inactive"
                            }`}
                          >
                            {banner.is_active ? "Active" : "Inactive"}
                          </span>
                        </td>

                        <td>
                          <div className="promobanners-row-actions">
                            <button
                              type="button"
                              onClick={() => handleEditClick(banner)}
                              className="promobanners-action-btn promobanners-action-btn--edit"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleActive(banner)}
                              className="promobanners-action-btn"
                            >
                              {banner.is_active ? "Deactivate" : "Activate"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(banner)}
                              className="promobanners-action-btn promobanners-action-btn--delete"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default PromotionalBanners;
