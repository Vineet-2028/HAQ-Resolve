import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import HomePage from "@/app/page";
import { WebSpeechRecognitionAdapter } from "@/lib/speech/recognition";

describe("Speech fallback and UI flow", () => {
  afterEach(() => {
    // Ensure window has no leftover mock
    delete (window as unknown as Record<string, unknown>).SpeechRecognition;
    delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
  });

  it("handles unsupported speech input gracefully in adapter and UI", () => {
    let capturedErrorCode: string | undefined;
    const adapter = new WebSpeechRecognitionAdapter({
      onError: (err) => {
        capturedErrorCode = err.code;
      },
    });

    expect(adapter.isSupported()).toBe(false);
    expect(adapter.getStatus()).toBe("unsupported");
    expect(adapter.start()).toBe(false);
    expect(capturedErrorCode).toBe("unsupported");
    adapter.dispose();

    render(<HomePage />);
    expect(
      screen.getByText(/इस ब्राउज़र में माइक्रोफ़ोन से हिंदी बोलने की सुविधा उपलब्ध नहीं है/i)
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/यहाँ लिखकर भेजें/i)).toBeEnabled();
  });

  it("completes the full Phase 1 journey via text fallback without fabricating status", async () => {
    const user = userEvent.setup();
    render(<HomePage />);

    const input = screen.getByLabelText(/यहाँ लिखकर भेजें/i);
    await user.type(input, "मेरी पेंशन तीन महीने से नहीं आई");
    await user.click(screen.getByRole("button", { name: /भेजें/i }));

    expect(
      screen.getByRole("heading", { name: "आप बिहार के किस जिले में रहते हैं?" })
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/यहाँ लिखकर भेजें/i), "गया");
    await user.click(screen.getByRole("button", { name: /भेजें/i }));

    expect(
      screen.getByRole("heading", {
        name: "क्या आपने पेंशन का पेमेंट स्टेटस चेक किया है?",
      })
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/यहाँ लिखकर भेजें/i), "पता नहीं");
    await user.click(screen.getByRole("button", { name: /भेजें/i }));

    expect(screen.getByRole("heading", { name: /अगले कदम के लिए कौन-सा तरीका ठीक रहेगा/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /वेबसाइट पर मदद/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /सरकारी या ऑफलाइन सहायता/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /पता नहीं — HAQ तरीका सुझाए/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /वेबसाइट पर मदद/i }));

    expect(screen.getByRole("heading", { name: "आपका अगला सही कदम" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "सरकारी भुगतान पृष्ठ पर साथ-साथ मार्गदर्शन" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /1\. वित्तीय वर्ष चुनें/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /यह कदम पूरा किया — अगला कदम/i }));
    expect(screen.getByRole("heading", { name: /2\. फ़िल्टर का प्रकार चुनें/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /यह कदम पूरा किया — अगला कदम/i }));
    expect(screen.getByRole("heading", { name: /3\. जानकारी केवल सरकारी पृष्ठ पर भरें/i })).toBeInTheDocument();
    expect(screen.getByText(/इस कदम के दौरान HAQ का माइक बंद है/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /बोलकर बातचीत शुरू करें/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /यह कदम पूरा किया — अगला कदम/i }));
    expect(screen.getByRole("heading", { name: /4\. परिणाम स्वयं देखें/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /मार्गदर्शन रोकें और HAQ पर लौटें/i }));
    expect(screen.getByRole("heading", { name: "आपका अगला सही कदम" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "और सहायता चाहिए" }));
    await user.click(screen.getByRole("button", { name: "पूरी जानकारी" }));
    expect(screen.getByText(/जिला: गया/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "जो जानकारी अभी अज्ञात है" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "सरकारी पृष्ठ पर मदद लें" }));
    expect(screen.getByRole("heading", { name: "आधिकारिक सरकारी स्रोत" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "सरकारी भुगतान पृष्ठ पर साथ-साथ मार्गदर्शन" })).toBeInTheDocument();
    const officialLink = screen.getAllByRole("link", { name: /आधिकारिक स्रोत खोलें/i })[0];
    expect(officialLink).toHaveAttribute(
      "href",
      "https://elabharthi.bihar.gov.in/Link1/PaymentReports/CheckBeneficiaryPaymentStatus.aspx"
    );
  }, 20000);

  it("opens result details with typed voice commands without changing the pension case", async () => {
    const user = userEvent.setup();
    render(<HomePage />);
    const send = async (text: string) => {
      await user.clear(screen.getByLabelText(/यहाँ लिखकर भेजें/i));
      await user.type(screen.getByLabelText(/यहाँ लिखकर भेजें/i), text);
      await user.click(screen.getByRole("button", { name: /भेजें/i }));
    };

    await send("मेरी पेंशन तीन महीने से नहीं आई");
    await send("गया");
    await send("नहीं");
    await send("नहीं");
    await send("नहीं");

    expect(screen.getByRole("heading", { name: "आपका अगला सही कदम" })).toBeInTheDocument();
    expect(screen.getByText(/HAQ से बोलकर और जानकारी मांगें/)).toBeInTheDocument();
    const helpInput = screen.getByLabelText(/यहाँ लिखकर भेजें/i);
    await user.type(helpInput, "aur madad karo");
    await user.click(screen.getByRole("button", { name: /भेजें/i }));
    expect(screen.getByRole("heading", { name: "आपको किस बात में मदद चाहिए?" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "पूरी जानकारी" }));
    expect(screen.getByRole("heading", { name: "जो जानकारी अभी अज्ञात है" })).toBeInTheDocument();
    expect(screen.getByText(/HAQ इसे नहीं देख सकता/)).toBeInTheDocument();
    expect(screen.getByText(/जिला: गया/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "सरल जानकारी पर वापस जाएं" }));
    expect(screen.getByRole("heading", { name: "आपका अगला सही कदम" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "जो जानकारी अभी अज्ञात है" })).not.toBeInTheDocument();
    expect(screen.getByText(/आपने पेंशन भुगतान स्थिति देखने में मदद मांगी है/)).toBeInTheDocument();

    const commandInput = screen.getByLabelText(/यहाँ लिखकर भेजें/i);
    await user.type(commandInput, "सरकारी स्रोत दिखाओ");
    await user.click(screen.getByRole("button", { name: /भेजें/i }));
    expect(screen.getByRole("heading", { name: "आधिकारिक सरकारी स्रोत" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "सरकारी भुगतान पृष्ठ पर साथ-साथ मार्गदर्शन" })).toBeInTheDocument();
  }, 20000);

  it("keeps the editable complaint draft and shareable assistance slip available on request", async () => {
    const user = userEvent.setup();
    render(<HomePage />);
    const send = async (text: string) => {
      await user.clear(screen.getByLabelText(/यहाँ लिखकर भेजें/i));
      await user.type(screen.getByLabelText(/यहाँ लिखकर भेजें/i), text);
      await user.click(screen.getByRole("button", { name: /भेजें/i }));
    };
    await send("मेरी पेंशन नहीं आई");
    await send("गया");
    await send("हाँ");
    await send("लंबित");
    await send("हाँ, मैं खुद कर सकता हूँ");
    await send("नहीं");
    expect(screen.getByRole("heading", { name: "आपका अगला सही कदम" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "और सहायता चाहिए" }));
    await user.click(screen.getByRole("button", { name: "शिकायत पत्र" }));
    const draft = screen.getByLabelText("जमा करने से पहले इसे पढ़ें और सुधारें:");
    expect(draft).toBeInTheDocument();
    await user.clear(draft);
    await user.type(draft, "मेरी पेंशन लंबित है। कृपया जाँचें।");
    expect(draft).toHaveValue("मेरी पेंशन लंबित है। कृपया जाँचें।");

    await user.click(screen.getByRole("button", { name: "सरल जानकारी पर वापस जाएं" }));
    await user.type(screen.getByLabelText(/यहाँ लिखकर भेजें/i), "सहायता पर्ची सुनाओ");
    await user.click(screen.getByRole("button", { name: /भेजें/i }));
    expect(screen.getByRole("heading", { name: "HAQ सहायता पर्ची" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "पर्ची सुनें" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "प्रिंट" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "कॉपी" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "डाउनलोड" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "मैं साझा करना चाहता/चाहती हूँ" })).toBeInTheDocument();
  }, 20000);
});
