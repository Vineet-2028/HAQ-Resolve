export const SOURCES_REGISTRY_VERSION = "2.0.0";
export const SOURCE_REVIEW_DATE = "2026-11-29";

export interface OfficialSourceEntry {
  id: string;
  agencyName: string;
  agencyNameHindi: string;
  serviceName: string;
  serviceNameHindi: string;
  url: string;
  jurisdiction: string;
  applicableSchemes: string[];
  supports: string;
  supportsHindi: string;
  requiredDocumentsHindi: string[];
  documentsExplicitlyListed: boolean;
  reviewDate: string;
  caveats: string[];
  caveatsHindi: string[];
  verifiedContactHindi?: string;
}

const commonCaveats = [
  "HAQ Resolve is an independent assistance prototype, not a government service.",
  "HAQ cannot access, query, or verify personal pension, Aadhaar, or bank records.",
  "Never share Aadhaar numbers, full bank-account numbers, OTPs, PINs, passwords, or beneficiary IDs with HAQ.",
];
const commonCaveatsHindi = [
  "HAQ एक स्वतंत्र सहायता प्रोटोटाइप है, सरकारी सेवा नहीं।",
  "HAQ निजी पेंशन, आधार या बैंक रिकॉर्ड नहीं देख सकता।",
  "HAQ में आधार नंबर, पूरा बैंक खाता नंबर, OTP, PIN, पासवर्ड या लाभार्थी ID न बताएं।",
];

export const OFFICIAL_SOURCES = {
  bihar_elabharthi_payment_status: {
    id: "bihar_elabharthi_payment_status",
    agencyName: "e-Labharthi, Government of Bihar / NIC-BSU",
    agencyNameHindi: "ई-लाभार्थी, बिहार सरकार / NIC-BSU",
    serviceName: "Beneficiary Payment Status",
    serviceNameHindi: "लाभार्थी भुगतान स्थिति",
    url: "https://elabharthi.bihar.gov.in/Link1/PaymentReports/CheckBeneficiaryPaymentStatus.aspx",
    jurisdiction: "Bihar",
    applicableSchemes: ["Bihar social-security pension schemes listed by e-Labharthi"],
    supports: "The official page provides Financial Year, filter type, and filter-text inputs to check a beneficiary payment status.",
    supportsHindi: "आधिकारिक पृष्ठ पर वित्तीय वर्ष, फ़िल्टर प्रकार और फ़िल्टर जानकारी चुनकर लाभार्थी भुगतान स्थिति देखी जा सकती है।",
    requiredDocumentsHindi: [],
    documentsExplicitlyListed: false,
    reviewDate: SOURCE_REVIEW_DATE,
    caveats: [...commonCaveats, "The portal may request identifying information directly. Enter it only on the official portal; HAQ does not need it."],
    caveatsHindi: [...commonCaveatsHindi, "पोर्टल पर पहचान की जानकारी सीधे मांगी जा सकती है। इसे केवल सरकारी पोर्टल पर स्वयं भरें; HAQ को यह जानकारी नहीं चाहिए।"],
  },
  bihar_elabharthi_home: {
    id: "bihar_elabharthi_home",
    agencyName: "e-Labharthi, Government of Bihar / NIC-BSU",
    agencyNameHindi: "ई-लाभार्थी, बिहार सरकार / NIC-BSU",
    serviceName: "e-Labharthi beneficiary services",
    serviceNameHindi: "ई-लाभार्थी लाभार्थी सेवाएं",
    url: "https://elabharthi.bihar.gov.in/",
    jurisdiction: "Bihar",
    applicableSchemes: ["Bihar welfare beneficiary services listed on the portal"],
    supports: "Official home page links payment status, Digital Seva Connect (Jeevan Pramaan), and life-certificate printing.",
    supportsHindi: "आधिकारिक मुख्य पृष्ठ पर भुगतान स्थिति, Digital Seva Connect (जीवन प्रमाण) और जीवन प्रमाण-पत्र प्रिंट करने के लिंक हैं।",
    requiredDocumentsHindi: [],
    documentsExplicitlyListed: false,
    reviewDate: SOURCE_REVIEW_DATE,
    caveats: commonCaveats,
    caveatsHindi: commonCaveatsHindi,
  },
  bihar_elabharthi_life_certificate: {
    id: "bihar_elabharthi_life_certificate",
    agencyName: "e-Labharthi, Government of Bihar / NIC-BSU",
    agencyNameHindi: "ई-लाभार्थी, बिहार सरकार / NIC-BSU",
    serviceName: "Digital Seva Connect and Print Life Certificate",
    serviceNameHindi: "Digital Seva Connect और जीवन प्रमाण-पत्र प्रिंट",
    url: "https://elabharthi.bihar.gov.in/Link1/Public/ViewMore.aspx",
    jurisdiction: "Bihar",
    applicableSchemes: ["Bihar e-Labharthi beneficiary services; exact scheme rule must be confirmed with the implementing service"],
    supports: "The portal links Jeevan Pramaan and certificate printing. Its 23 June 2026 notice directs beneficiaries who have not completed life authentication to a nearby CSC.",
    supportsHindi: "पोर्टल पर जीवन प्रमाण सेवा और प्रमाण-पत्र प्रिंट का लिंक है। 23 जून 2026 की सूचना में जीवन प्रमाणीकरण न कराने वाले लाभार्थियों को नजदीकी CSC जाने को कहा गया है।",
    requiredDocumentsHindi: [],
    documentsExplicitlyListed: false,
    reviewDate: SOURCE_REVIEW_DATE,
    caveats: [...commonCaveats, "The exact verification rule can vary by scheme; confirm the process for the beneficiary's scheme with e-Labharthi or the service provider. The portal does not publish a document checklist on these pages."],
    caveatsHindi: [...commonCaveatsHindi, "सटीक सत्यापन नियम योजना के अनुसार अलग हो सकते हैं। ई-लाभार्थी या सेवा प्रदाता से लागू योजना की प्रक्रिया पूछें। देखे गए पृष्ठों पर दस्तावेज़ सूची नहीं दी गई है।"],
  },
  bihar_sspmis_scheme_list: {
    id: "bihar_sspmis_scheme_list",
    agencyName: "Social Welfare Department, Government of Bihar (SSPMIS)",
    agencyNameHindi: "समाज कल्याण विभाग, बिहार सरकार (SSPMIS)",
    serviceName: "Social Security Pension Management Information System",
    serviceNameHindi: "सामाजिक सुरक्षा पेंशन प्रबंधन सूचना प्रणाली",
    url: "https://www.sspmis.bihar.gov.in/",
    jurisdiction: "Bihar",
    applicableSchemes: ["Mukhyamantri Vridhjan Pension", "Indira Gandhi Old Age", "Indira Gandhi Widow", "Laxmi Bai Social Security", "Bihar State Disability", "Indira Gandhi Disability"],
    supports: "The official system lists beneficiary status and scheme-specific reports for these named pensions.",
    supportsHindi: "आधिकारिक प्रणाली लाभार्थी स्थिति और ऊपर दी गई योजनाओं की योजना-वार रिपोर्ट सूचीबद्ध करती है।",
    requiredDocumentsHindi: [],
    documentsExplicitlyListed: false,
    reviewDate: SOURCE_REVIEW_DATE,
    caveats: [...commonCaveats, "A scheme name reported by a user is not independently verified by HAQ."],
    caveatsHindi: [...commonCaveatsHindi, "उपयोगकर्ता द्वारा बताया गया योजना नाम HAQ ने अलग से सत्यापित नहीं किया है।"],
  },
  uidai_dbt_aadhaar: {
    id: "uidai_dbt_aadhaar",
    agencyName: "Unique Identification Authority of India (UIDAI)",
    agencyNameHindi: "भारतीय विशिष्ट पहचान प्राधिकरण (UIDAI)",
    serviceName: "Aadhaar and DBT guidance",
    serviceNameHindi: "आधार और DBT जानकारी",
    url: "https://uidai.gov.in/en/direct-benefit-transfer",
    jurisdiction: "India; use only if the beneficiary's scheme requires Aadhaar-based DBT",
    applicableSchemes: ["Schemes whose applicable rules require Aadhaar-based DBT; not assumed for every Bihar pension"],
    supports: "UIDAI says the bank links Aadhaar and seeds the NPCI mapper for DBT; its bank-seeding-status link fetches data from NPCI. The account holder must submit the bank's mandate/consent form.",
    supportsHindi: "UIDAI के अनुसार DBT के लिए बैंक खाते को NPCI mapper में सीड करता है; UIDAI का स्थिति लिंक NPCI से जानकारी लेता है। लाभार्थी बैंक का मैंडेट/सहमति फॉर्म देता है।",
    requiredDocumentsHindi: ["बैंक का मैंडेट/सहमति फॉर्म; अन्य कागज़ बैंक अपनी प्रक्रिया के अनुसार बताएगा।"],
    documentsExplicitlyListed: true,
    reviewDate: SOURCE_REVIEW_DATE,
    caveats: [...commonCaveats, "UIDAI states that the seeding-status information is fetched from NPCI and UIDAI is not responsible for its correctness. Do not assume Aadhaar seeding is the cause of a delayed pension."],
    caveatsHindi: [...commonCaveatsHindi, "UIDAI बताता है कि सीडिंग स्थिति NPCI से आती है और उसकी शुद्धता की जिम्मेदारी UIDAI की नहीं है। केवल देरी के आधार पर आधार सीडिंग को कारण न मानें।"],
  },
  dbt_bharat_seeding: {
    id: "dbt_bharat_seeding",
    agencyName: "Direct Benefit Transfer Mission, Government of India",
    agencyNameHindi: "प्रत्यक्ष लाभ अंतरण मिशन, भारत सरकार",
    serviceName: "Aadhaar Seeding Process",
    serviceNameHindi: "आधार सीडिंग प्रक्रिया",
    url: "https://dbtbharat.gov.in/data/dbt_payments/Step-by-Step-guide-for-getting-Aadhaar-Seeding.pdf",
    jurisdiction: "India; conditional on the pension scheme using Aadhaar-based DBT",
    applicableSchemes: ["Aadhaar-based DBT only"],
    supports: "The guide says a customer submits a signed consent form to the bank; the bank links the account and updates the NPCI mapper. The bank determines any additional documents it needs.",
    supportsHindi: "मार्गदर्शिका के अनुसार ग्राहक हस्ताक्षरित सहमति फॉर्म बैंक को देता है; बैंक खाता लिंक करके NPCI mapper अपडेट करता है। अतिरिक्त कागज़ बैंक बताएगा।",
    requiredDocumentsHindi: ["बैंक का सहमति फॉर्म; अतिरिक्त कागज़ बैंक से पूछें।"],
    documentsExplicitlyListed: true,
    reviewDate: SOURCE_REVIEW_DATE,
    caveats: [...commonCaveats, "The guide is general DBT guidance and does not prove Aadhaar seeding is required for a particular Bihar pension scheme."],
    caveatsHindi: [...commonCaveatsHindi, "यह सामान्य DBT मार्गदर्शिका है; इससे किसी खास बिहार पेंशन में आधार सीडिंग की अनिवार्यता सिद्ध नहीं होती।"],
  },
  bihar_lok_shikayat: {
    id: "bihar_lok_shikayat",
    agencyName: "Bihar Right to Public Grievance Redressal (Lok Shikayat)",
    agencyNameHindi: "बिहार लोक शिकायत निवारण अधिकार (लोक शिकायत)",
    serviceName: "Public grievance for delay/failure of a State benefit",
    serviceNameHindi: "राज्य योजना का लाभ देर से/न मिलने पर लोक शिकायत",
    url: "https://lokshikayat.bihar.gov.in/",
    jurisdiction: "Bihar State Government schemes and services",
    applicableSchemes: ["State schemes/services; submit one matter to the appropriate public authority"],
    supports: "The official Act page says delay/failure to receive a State benefit may be raised, filing is free, and online, receiving-counter, and toll-free channels are available. It describes hearing/decision information within 60 working days; this is not a promise that pension payment will be released in that period.",
    supportsHindi: "आधिकारिक अधिनियम पृष्ठ राज्य योजना का लाभ देर/न मिलने पर शिकायत, निःशुल्क आवेदन, ऑनलाइन/काउंटर/टोल-फ्री माध्यम बताता है। सुनवाई/निर्णय की समय-सीमा 60 कार्य दिवस बताई गई है; यह पेंशन भुगतान की गारंटी नहीं है।",
    requiredDocumentsHindi: [],
    documentsExplicitlyListed: false,
    reviewDate: SOURCE_REVIEW_DATE,
    caveats: [...commonCaveats, "HAQ only drafts text; it does not file a complaint. The receiving authority determines the matter's jurisdiction and any supporting evidence."],
    caveatsHindi: [...commonCaveatsHindi, "HAQ केवल मसौदा बनाता है, शिकायत दर्ज नहीं करता। अधिकारिता और सहायक साक्ष्य संबंधित प्राधिकरण तय करता है।"],
    verifiedContactHindi: "टोल-फ्री: 1800 345 6284 (आधिकारिक पृष्ठ पर शिकायत दर्ज/स्थिति पूछने हेतु दिया गया है)।",
  },
  rbi_ombudsman_2026: {
    id: "rbi_ombudsman_2026",
    agencyName: "Reserve Bank of India",
    agencyNameHindi: "भारतीय रिज़र्व बैंक",
    serviceName: "Reserve Bank - Integrated Ombudsman Scheme, 2026",
    serviceNameHindi: "रिज़र्व बैंक एकीकृत लोकपाल योजना, 2026",
    url: "https://www.rbi.org.in/Scripts/FAQView.aspx?Id=153",
    jurisdiction: "Eligible RBI-regulated entities; maintainability rules apply",
    applicableSchemes: ["Banking service complaints that meet RB-IOS 2026 coverage and admissibility rules"],
    supports: "The RBI FAQ says the customer must first complain to the regulated entity; an Ombudsman complaint may follow if no reply within 30 days (or the applicable higher timeline) or the response is unsatisfactory. CMS is the online channel.",
    supportsHindi: "RBI FAQ के अनुसार पहले संबंधित बैंक/विनियमित संस्था में शिकायत करें। 30 दिन (या लागू अधिक समय) में जवाब न मिले अथवा जवाब से संतुष्टि न हो तो पात्र शिकायत RBI लोकपाल तक जा सकती है। ऑनलाइन माध्यम CMS है।",
    requiredDocumentsHindi: ["पहले बैंक/विनियमित संस्था को दी गई शिकायत और उसका जवाब/प्रमाण, यदि उपलब्ध हो; पूरी पात्रता RBI FAQ में जाँचें।"],
    documentsExplicitlyListed: true,
    reviewDate: SOURCE_REVIEW_DATE,
    caveats: [...commonCaveats, "The Ombudsman covers only listed regulated entities and maintainable complaints; it is not a pension-payment tracking service."],
    caveatsHindi: [...commonCaveatsHindi, "लोकपाल केवल सूचीबद्ध विनियमित संस्थाओं और पात्र शिकायतों को देखता है; यह पेंशन भुगतान ट्रैकिंग सेवा नहीं है।"],
    verifiedContactHindi: "RBI शिकायत प्रबंधन प्रणाली (CMS): cms.rbi.org.in; संपर्क केंद्र 14448 मार्गदर्शन देता है, शिकायत दर्ज नहीं करता।",
  },
} satisfies Record<string, OfficialSourceEntry>;

export type OfficialSourceId = keyof typeof OFFICIAL_SOURCES;

export function getOfficialSource(id: OfficialSourceId): OfficialSourceEntry {
  return OFFICIAL_SOURCES[id];
}
