import { makePack } from "./makePack";

export const englishPack = makePack("english", "English", "english_text_cues", [
  ["pension_delay", "my pension has not arrived"], ["pension_delay", "I have not received my pension"],
  ["yes", "yes"], ["yes", "yeah"], ["no", "no"], ["unknown", "I don't know"], ["uncertain", "maybe"],
  ["payment_stopped", "my pension payments stopped"], ["partial_payment", "I received only part of my pension"],
  ["status_checked", "I checked the payment status", "Status-check question"], ["status_not_checked", "I have not checked the status"],
  ["status_unknown", "I do not know if I checked it"], ["payment_pending", "the status says payment is pending"],
  ["payment_paid", "the status says payment was paid"], ["payment_failed", "payment failed"],
  ["payment_rejected", "payment was rejected"], ["bank_problem", "there is a bank or DBT problem"],
  ["life_verification_problem", "I have a life certificate problem"], ["unresolved_grievance", "my grievance is unresolved"],
  ["mobile_no", "I cannot use a mobile phone", "Digital capability question"], ["mobile_yes", "I can do this on my phone"],
  ["mobile_unsure", "I am not sure how to use the phone"], ["helper_yes", "my son can help me", "Trusted helper question"],
  ["helper_no", "I do not have anyone who can help"], ["preference_official", "I want official assistance"],
  ["preference_declined", "I do not want assistance"], ["preference_self", "I want to try it myself"],
  ["portal_consent", "yes open the government portal", "Guided portal consent"], ["portal_refusal", "do not open the portal yet"],
  ["progress_done", "I completed this step"], ["correction", "three months, not four", "Fact correction", "The later duration is a candidate correction and needs confirmation."],
  ["repeat", "please repeat the question"], ["back", "go back to the previous question"], ["stop", "stop this conversation"], ["restart", "start a new case"],
]);
