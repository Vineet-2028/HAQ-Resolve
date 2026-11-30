import { makePack } from "./makePack";

export const hindiPack = makePack("hindi", "Hindi", "legacy_hindi_hinglish_plus_authored_cues", [
  ["pension_delay", "मेरी पेंशन नहीं आई", "Initial complaint"], ["pension_delay", "पेंशन नहीं मिल रही"],
  ["yes", "हाँ"], ["yes", "जी हाँ"], ["no", "नहीं"], ["no", "ना"], ["unknown", "पता नहीं"], ["uncertain", "शायद"],
  ["payment_stopped", "पेंशन बंद हो गई"], ["partial_payment", "पूरी पेंशन नहीं आई"],
  ["status_checked", "पेमेंट स्टेटस चेक किया", "Status-check question"], ["status_not_checked", "स्टेटस नहीं देखा"],
  ["status_unknown", "मुझे नहीं पता स्टेटस देखा था या नहीं"], ["payment_pending", "स्टेटस में भुगतान लंबित दिखा"],
  ["payment_paid", "स्टेटस में भुगतान सफल दिखा"], ["payment_failed", "भुगतान असफल दिखा"],
  ["payment_rejected", "भुगतान अस्वीकार दिखा"], ["bank_problem", "बैंक में भुगतान की समस्या है"],
  ["life_verification_problem", "जीवन प्रमाण में दिक्कत है"], ["unresolved_grievance", "मेरी शिकायत का समाधान नहीं हुआ"],
  ["mobile_no", "मुझे मोबाइल चलाना नहीं आता", "Digital capability question"], ["mobile_yes", "मैं मोबाइल से कर सकता हूँ"],
  ["mobile_unsure", "मुझे मोबाइल पर करना नहीं आता, पता नहीं कैसे"], ["helper_yes", "मेरा बेटा मेरी मदद कर सकता है", "Trusted helper question"],
  ["helper_no", "मेरे पास कोई मदद करने वाला नहीं है"], ["preference_official", "मुझे सरकारी सहायता चाहिए"],
  ["preference_declined", "मुझे मदद नहीं चाहिए"], ["preference_self", "मैं खुद करना चाहता हूँ"],
  ["portal_consent", "हाँ सरकारी पोर्टल खोलें", "Guided portal consent"], ["portal_refusal", "अभी पोर्टल मत खोलिए"],
  ["progress_done", "यह कदम पूरा हो गया"], ["correction", "तीन नहीं चार महीने", "Fact correction", "The first number is rejected; use the later value only after confirmation."],
  ["repeat", "सवाल दोबारा बताइए"], ["back", "पिछले सवाल पर वापस जाएँ"], ["stop", "बातचीत रोक दीजिए"], ["restart", "नया मामला शुरू करें"],
]);
