import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import PromotionalBanners from "./PromotionalBanners";
import promotionalBannersApi from "../api/promotionalBannersApi";
import * as catalogApi from "../api/catalogApi";

const mockPromoBanners = [
  {
    id: "promo-1",
    banner_type: "customer_app",
    banner_category: "promotional",
    image_url: "https://example.com/promo1.png",
    storage_path: "banner_promo1.png",
    display_order: 1,
    is_active: true,
    offer_percentage: 15,
    redirect_url: null,
  },
];

const mockThirdPartyBanners = [
  {
    id: "tp-1",
    banner_type: "customer_app",
    banner_category: "third_party",
    image_url: "https://example.com/tp1.png",
    storage_path: "banner_tp1.png",
    display_order: 1,
    is_active: true,
    offer_percentage: 0,
    redirect_url: "https://partner.neatify.com/special",
  },
];

describe("PromotionalBanners Component Subtab & Third-Party Integration Tests", () => {
  let triggerAlertMock;
  let triggerConfirmMock;

  beforeEach(() => {
    jest.clearAllMocks();
    triggerAlertMock = jest.fn();
    triggerConfirmMock = jest.fn();

    jest.spyOn(promotionalBannersApi, "getBannerLocations").mockResolvedValue([]);
    jest.spyOn(catalogApi, "getServices").mockResolvedValue([]);
    jest.spyOn(promotionalBannersApi, "getPromotionalBanners").mockImplementation(async (params) => {
      if (params && params.banner_category === "third_party") {
        return mockThirdPartyBanners;
      }
      return mockPromoBanners;
    });
  });

  it("renders both subtabs and defaults to Promotional Banners", async () => {
    render(<PromotionalBanners triggerAlert={triggerAlertMock} triggerConfirm={triggerConfirmMock} />);

    expect(screen.getByRole("button", { name: /Promotional Banners/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Third-Party Banners/i })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/Offer Percentage \(%\)/i)).toBeInTheDocument();
    });

    // Verify promotional banner is rendered
    expect(await screen.findByText(/15% OFF/i)).toBeInTheDocument();
  });

  it("switches to Third-Party Banners subtab, loads data, and displays third-party fields", async () => {
    render(<PromotionalBanners triggerAlert={triggerAlertMock} triggerConfirm={triggerConfirmMock} />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Third-Party Banners/i })).toBeInTheDocument();
    });

    const tpTabBtn = screen.getByRole("button", { name: /Third-Party Banners/i });
    fireEvent.click(tpTabBtn);

    await waitFor(() => {
      expect(promotionalBannersApi.getPromotionalBanners).toHaveBeenCalledWith({
        banner_category: "third_party",
      });
    });

    // Third-party banner should now be displayed
    expect(await screen.findByText("https://partner.neatify.com/special")).toBeInTheDocument();

    // Form label for redirect URL should indicate required
    expect(screen.getByText(/Redirect URL \(Required for Third-Party\)/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Test Link/i })).toBeInTheDocument();
  });

  it("validates redirect URL on Test Link click", async () => {
    const openSpy = jest.spyOn(window, "open").mockImplementation(() => {});

    render(<PromotionalBanners triggerAlert={triggerAlertMock} triggerConfirm={triggerConfirmMock} />);

    // Switch to third party tab
    fireEvent.click(screen.getByRole("button", { name: /Third-Party Banners/i }));

    const urlInput = await screen.findByPlaceholderText(/https:\/\/example.com or https:\/\/wa.me/i);
    const testLinkBtn = screen.getByRole("button", { name: /Test Link/i });

    // Case 1: Empty URL triggers info alert
    fireEvent.change(urlInput, { target: { value: "" } });
    fireEvent.click(testLinkBtn);
    expect(triggerAlertMock).toHaveBeenCalledWith(
      "Please enter a Redirect URL first to test.",
      "Required",
      "info"
    );

    // Case 2: Insecure HTTP triggers error alert
    fireEvent.change(urlInput, { target: { value: "http://insecure.com" } });
    fireEvent.click(testLinkBtn);
    expect(triggerAlertMock).toHaveBeenCalledWith(
      expect.stringContaining("must use HTTPS"),
      "Invalid URL",
      "error"
    );

    // Case 3: Valid HTTPS opens safe window
    fireEvent.change(urlInput, { target: { value: "https://partner.neatify.com/valid" } });
    fireEvent.click(testLinkBtn);
    expect(openSpy).toHaveBeenCalledWith(
      "https://partner.neatify.com/valid",
      "_blank",
      "noopener,noreferrer"
    );

    openSpy.mockRestore();
  });

  it("applies AppConfiguration-style selected class on active subtab and renders table columns and actions", async () => {
    render(<PromotionalBanners triggerAlert={triggerAlertMock} triggerConfirm={triggerConfirmMock} />);

    const promoBtn = screen.getByRole("button", { name: /Promotional Banners/i });
    const tpBtn = screen.getByRole("button", { name: /Third-Party Banners/i });

    expect(promoBtn).toHaveClass("selected");
    expect(tpBtn).not.toHaveClass("selected");

    expect(await screen.findByText(/15% OFF/i)).toBeInTheDocument();

    // Table headers and action buttons are visible
    expect(screen.getByRole("columnheader", { name: /Priority/i })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /Preview/i })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /Status/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Edit$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Deactivate$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Delete$/i })).toBeInTheDocument();

    // Switch subtab
    fireEvent.click(tpBtn);
    await waitFor(() => {
      expect(tpBtn).toHaveClass("selected");
    });
    expect(promoBtn).not.toHaveClass("selected");
    expect(await screen.findByText("https://partner.neatify.com/special")).toBeInTheDocument();
  });

  it("shows existing image preview and Cancel Edit when editing a banner, preserving all controls", async () => {
    window.scrollTo = jest.fn();
    render(<PromotionalBanners triggerAlert={triggerAlertMock} triggerConfirm={triggerConfirmMock} />);

    const editBtn = await screen.findByRole("button", { name: /^Edit$/i });
    fireEvent.click(editBtn);

    expect(screen.getByRole("heading", { name: /Edit Promotional Banner/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Cancel Edit/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Update Banner/i })).toBeInTheDocument();

    const previewImg = screen.getByAltText("Banner preview");
    expect(previewImg).toHaveAttribute("src", "https://example.com/promo1.png");

    // Cancel edit resets back to Add state
    fireEvent.click(screen.getByRole("button", { name: /Cancel Edit/i }));
    expect(screen.getByRole("heading", { name: /Add New Promotional Banner/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Upload Banner/i })).toBeInTheDocument();
  });
});
