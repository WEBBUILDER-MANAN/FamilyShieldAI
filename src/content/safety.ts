// Bundled with the app so it works fully offline. Reviewed against public advisories from
// I4C (Indian Cyber Crime Coordination Centre), PIB fact-checks and the Department of Telecommunications.

export interface ArticleSection {
  heading: string;
  body?: string;
  bullets?: string[];
  steps?: string[];
}

export interface Article {
  slug: string;
  title: string;
  summary: string;
  category: "Scam explainer" | "Tactics" | "Stay safe" | "Report fraud";
  minutes: number;
  icon: "landmark" | "masks" | "shield" | "siren" | "voice" | "heart";
  sections: ArticleSection[];
}

export const ARTICLES: Article[] = [
  {
    slug: "digital-arrest",
    title: "Digital arrest scams, explained",
    summary: "How fake officers trap people on video calls — and the one fact that breaks the spell.",
    category: "Scam explainer",
    minutes: 4,
    icon: "landmark",
    sections: [
      { heading: "The one fact to remember", body: "There is no such thing as a “digital arrest” in Indian law. Police, CBI, ED, customs or courts never arrest, question or ‘hold’ anyone over a video call, and never ask for money to settle a case." },
      {
        heading: "How the scam usually unfolds",
        steps: [
          "A call or automated message says a parcel in your name was seized (drugs, fake passports), your SIM/Aadhaar was used in a crime, or your number will be disconnected.",
          "You are ‘transferred’ to a police or CBI ‘officer’, often on WhatsApp or Skype video, sometimes in uniform with a police-station backdrop.",
          "They show fake arrest warrants or court orders and say you are under ‘digital arrest’. You must stay on camera and not tell anyone.",
          "To ‘prove your innocence’ you are told to transfer savings to an ‘RBI verification’ or ‘safe’ account, promised a refund later.",
          "The pressure can last hours or days. The money is moved out within minutes.",
        ],
      },
      {
        heading: "Red flags",
        bullets: [
          "Any official asking you to stay on a video call or keep it secret",
          "Payment demanded for verification, bail, fine or ‘security deposit’",
          "Requests to install apps, share your screen, or reveal OTP/UPI PIN",
          "Threats of immediate arrest, account freezing or SIM blocking",
          "Documents sent over WhatsApp with seals and signatures",
        ],
      },
      {
        heading: "What to do right now",
        steps: [
          "Hang up. You are allowed to end the call — real officers will not object.",
          "Tell a family member immediately. Use FamilyShield's SOS button.",
          "If money was sent, call 1930 at once — speed improves the chance of stopping the transfer.",
          "Report the number on Sanchar Saathi (Chakshu) and the complaint at cybercrime.gov.in.",
        ],
      },
    ],
  },
  {
    slug: "impersonation-tactics",
    title: "Common impersonation tactics",
    summary: "The scripts scammers reuse — courier, TRAI, bank KYC, ‘relative in trouble’ and more.",
    category: "Tactics",
    minutes: 5,
    icon: "masks",
    sections: [
      { heading: "Courier / customs parcel", body: "“Your FedEx/DHL parcel to Taiwan contains drugs.” The call is transferred to fake ‘Mumbai Police’ or ‘NCB’. Couriers do not connect you to police." },
      { heading: "TRAI / telecom disconnection", body: "“Your number will be disconnected in 2 hours; press 9.” TRAI does not disconnect individual numbers or call customers about crimes." },
      { heading: "Bank KYC or account blocked", body: "SMS with a link to ‘update PAN/KYC’ or the account will be blocked today. Banks never ask you to share OTPs or update KYC through links in SMS." },
      { heading: "Fake ‘RBI safe account’", body: "Victims are told to move money to an RBI-supervised account for checking. The RBI does not hold accounts for individuals." },
      { heading: "Relative in trouble (possible voice cloning)", body: "A call that sounds like your son or grandson says he's been arrested or had an accident and needs money urgently, often with a ‘police officer’ joining. Short voice clips from social media can be used to imitate voices." },
      { heading: "Electricity or gas bill disconnection", body: "“Your power will be cut tonight; call this officer.” Utilities send official bills, not threats from mobile numbers." },
      { heading: "Sextortion video calls", body: "An unknown video call records you, then ‘police’ threaten a case unless you pay. Do not pay — report it." },
      { heading: "Part-time job / task scams", body: "Easy money for liking videos, then ‘investments’ to unlock earnings. You will never get the money back." },
    ],
  },
  {
    slug: "safety-rules",
    title: "Ten golden safety rules",
    summary: "Simple habits that stop most frauds before they start. Share them with your parents.",
    category: "Stay safe",
    minutes: 3,
    icon: "shield",
    sections: [
      {
        heading: "Rules for the whole family",
        steps: [
          "Never share an OTP, UPI PIN, CVV or password — with anyone, for any reason.",
          "You only need a UPI PIN to SEND money, never to receive it.",
          "Hang up and call back on a number you find yourself — from the bank card, official website or bill.",
          "Nobody official will ask you to keep a call secret from your family.",
          "Don't install apps (AnyDesk, TeamViewer, APK files) because a caller asks.",
          "Don't click links in unexpected SMS or WhatsApp messages.",
          "Pause before any large or urgent payment. Use the Family Circuit Breaker.",
          "Agree on a family code word to verify emergency calls.",
          "Keep your social media private; scammers use posted voice and video.",
          "If something feels wrong, it probably is. It's always OK to say ‘I'll call you back’.",
        ],
      },
    ],
  },
  {
    slug: "voice-and-deepfakes",
    title: "Voice clones and deepfake videos",
    summary: "What AI-faked media can and can't do, and how to verify a caller you love.",
    category: "Stay safe",
    minutes: 3,
    icon: "voice",
    sections: [
      { heading: "What's possible today", body: "Voices can be imitated from short recordings, and faces can be swapped in video calls. Quality varies — some fakes are convincing, many show glitches. No app, including FamilyShield, can guarantee detection." },
      {
        heading: "Verify the person, not the voice",
        bullets: [
          "Ask a question only the real person would know",
          "Use your family code word",
          "Hang up and call them back on their saved number",
          "Call another family member who would know where they are",
        ],
      },
      {
        heading: "Signs worth noticing in video",
        bullets: [
          "Lips not matching the words",
          "Blurring or flicker around the face edges, hair or glasses",
          "Unnatural blinking or a ‘frozen’ expression",
          "Lighting on the face that doesn't match the room",
        ],
      },
      { heading: "Remember", body: "Fear and urgency in a voice are normal in real emergencies too — they are not proof of a fake. The safest check is always to verify through another channel." },
    ],
  },
  {
    slug: "report-cybercrime",
    title: "How to report cyber fraud in India",
    summary: "The fastest steps after a scam — the first hours matter most.",
    category: "Report fraud",
    minutes: 3,
    icon: "siren",
    sections: [
      {
        heading: "If money has been sent",
        steps: [
          "Call 1930 (National Cyber Crime Helpline) immediately. Quick reporting gives the best chance of the transaction being put on hold.",
          "Call your bank's official helpline to block cards/UPI and report the transaction.",
          "File a complaint at cybercrime.gov.in and note the acknowledgement number.",
          "Visit your nearest police station or cyber cell if asked, with your evidence.",
        ],
      },
      {
        heading: "Evidence to keep",
        bullets: [
          "Screenshots of messages, call logs and the caller's number",
          "Transaction IDs, UPI reference numbers, account names",
          "Any links, app names or documents the scammer sent",
          "Your FamilyShield safety report (History → Export)",
        ],
      },
      {
        heading: "If no money was lost",
        bullets: [
          "Report the suspicious call or message on Sanchar Saathi → Chakshu (sancharsaathi.gov.in)",
          "Block the number and tell your family",
          "Check connections registered in your name on Sanchar Saathi",
        ],
      },
    ],
  },
  {
    slug: "talking-to-parents",
    title: "Talking to elderly parents about scams",
    summary: "A gentle, respectful way to prepare the people most often targeted.",
    category: "Stay safe",
    minutes: 3,
    icon: "heart",
    sections: [
      { heading: "Make it a conversation, not a lecture", body: "Scammers target trust and politeness — qualities to be proud of. Share real news stories, and admit that anyone, including you, could be fooled." },
      {
        heading: "Agree on a plan together",
        steps: [
          "Pick a family code word for emergencies.",
          "Agree that any payment above an amount you choose will go through the Circuit Breaker.",
          "Save 1930 and your number as emergency contacts.",
          "Practise saying: “I'll call my son/daughter first and call you back.”",
        ],
      },
      { heading: "Afterwards", body: "If they've been targeted, respond with reassurance, not blame. Shame keeps people silent — and silence is what scammers rely on." },
    ],
  },
];

export const HELPLINES = [
  { label: "National Cyber Crime Helpline", value: "1930", href: "tel:1930" },
  { label: "Report online", value: "cybercrime.gov.in", href: "https://cybercrime.gov.in" },
  { label: "Report fraud calls (Chakshu)", value: "sancharsaathi.gov.in", href: "https://sancharsaathi.gov.in" },
  { label: "Police emergency", value: "112", href: "tel:112" },
];
