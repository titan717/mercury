/**
 * Mercury legal documents. Plain data so the pages render without a CMS and stay reviewable in git.
 * Operator: Amit (India). Contact: iamamit2official@gmail.com.
 */
export const LEGAL = {
  product: "Mercury",
  operator: "Amit",
  email: "iamamit2official@gmail.com",
  country: "India",
  site: "https://secretsgg.vercel.app",
  effective: "6 December 2026",
};

export type LegalBlock = { h?: string; p?: string[]; list?: string[] };
export type LegalDoc = { id: string; title: string; short: string; summary: string; blocks: LegalBlock[] };

const E = LEGAL.email;

export const DOCS: LegalDoc[] = [
  {
    id: "terms",
    title: "Terms of Service",
    short: "Terms",
    summary: "The agreement between you and Mercury: who can use it, what you own, and what we each promise.",
    blocks: [
      {
        p: [
          `These Terms govern your use of ${LEGAL.product}, including the website at ${LEGAL.site}, the desktop apps for Windows and Linux, the Android app, and the related APIs (together, the "Service"). The Service is operated by ${LEGAL.operator}, an individual based in ${LEGAL.country} ("we", "us"). By creating an account or using the Service you agree to these Terms. If you don't agree, please don't use the Service.`,
        ],
      },
      {
        h: "1. Who can use Mercury",
        list: [
          "You must be at least 13 years old. If you are under 18, or under the age of majority where you live, you may use Mercury only with the consent and supervision of a parent or legal guardian, who agrees to these Terms on your behalf.",
          "You must give accurate sign-up information and keep your password and devices secure. You are responsible for activity on your account.",
          "You may not use Mercury if you have been barred from it before, or if the law where you live forbids it.",
        ],
      },
      {
        h: "2. Your content",
        p: [
          "You keep ownership of the messages, files, images, voice notes, profile details and other material you post (\"Your Content\").",
          "You give us a worldwide, non-exclusive, royalty-free licence to host, store, copy, transmit, resize and display Your Content only as needed to run, secure and improve the Service for you and the people you share it with. This licence ends when you delete the content or your account, except for copies other people have already received, and backups that expire on their normal schedule (at most 30 days).",
          "You confirm you have the rights to post Your Content and that it doesn't break the law or our Acceptable Use Policy.",
        ],
      },
      {
        h: "3. Calls, AI and connected services",
        list: [
          "Voice and video calls connect directly between participants wherever possible. When a direct path isn't available, the media may pass through an encrypted relay. We do not record calls.",
          "AI features send your prompt and the context you choose to an AI model provider to generate a reply. AI output can be wrong; check anything important before relying on it.",
          "If you connect a third-party account such as GitHub, you authorise us to act on your behalf within the permissions you grant. That provider's own terms also apply. You can disconnect at any time in Settings.",
          "Device features (for example the browser terminal or Android debugging over USB) act only on devices you connect and approve. You are responsible for the commands you run.",
        ],
      },
      {
        h: "4. Acceptable use",
        p: ["You agree to follow our Acceptable Use Policy and Community Guidelines, which form part of these Terms."],
      },
      {
        h: "5. Apps and updates",
        p: [
          "The desktop and Android apps may check GitHub Releases for new versions and install updates you approve. Updates may add, change or remove features. Older versions may stop working with the Service.",
        ],
      },
      {
        h: "6. Suspension and ending",
        p: [
          "You can stop using Mercury and delete your account at any time from Settings → Account, or by emailing us. We may suspend or end access if you seriously or repeatedly break these Terms, if the law requires it, or to protect other people or the Service. Where reasonable we will tell you why and give you a chance to respond.",
        ],
      },
      {
        h: "7. The Service is provided as is",
        p: [
          "Mercury is offered free of charge and provided \"as is\" and \"as available\". To the fullest extent the law allows, we make no warranties that it will be uninterrupted, error-free or fit for a particular purpose. Keep your own copies of anything you can't afford to lose.",
        ],
      },
      {
        h: "8. Limitation of liability",
        p: [
          "To the fullest extent the law allows, we are not liable for indirect, incidental, special, consequential or punitive damages, or for loss of data, profits or goodwill. Our total liability for any claim relating to the Service is limited to INR 5,000 or the amount you paid us in the past 12 months, whichever is greater. Nothing in these Terms limits liability that cannot be limited by law.",
        ],
      },
      {
        h: "9. Indemnity",
        p: [
          "If someone brings a claim against us because of Your Content or your breach of these Terms, you agree to cover the reasonable costs of that claim, to the extent the law allows.",
        ],
      },
      {
        h: "10. Governing law and disputes",
        p: [
          `These Terms are governed by the laws of India. Courts in Bengaluru, Karnataka have exclusive jurisdiction, unless the consumer protection law of the place you live gives you the right to bring proceedings there. Before going to court, please email ${E} so we can try to resolve it informally within 30 days.`,
        ],
      },
      {
        h: "11. Changes",
        p: [
          "We may update these Terms. For material changes we will give notice in the app at least 14 days before they apply. If you keep using Mercury after that, the new Terms apply.",
        ],
      },
      { h: "12. Contact", p: [`${LEGAL.operator} · ${E} · ${LEGAL.country}`] },
    ],
  },
  {
    id: "privacy",
    title: "Privacy Policy",
    short: "Privacy",
    summary: "What we collect, why, where it lives, how long we keep it and the rights you have over it.",
    blocks: [
      {
        p: [
          `This policy explains how ${LEGAL.operator} ("we") handles personal data when you use ${LEGAL.product}. We act as the Data Fiduciary under India's Digital Personal Data Protection Act, 2023, and as controller for the purposes of the GDPR where it applies.`,
        ],
      },
      {
        h: "What we collect",
        list: [
          "Account details: email address, username, display name, password (stored only as a salted hash), and optional profile details such as avatar, banner, bio, pronouns, accent colour and links.",
          "Content: messages, reactions, files, images, voice notes, Docks, channels, notes and anything else you post or upload.",
          "Connections: the people and Docks you follow or join, and blocks or mutes you set.",
          "Connected accounts: if you connect GitHub, an access token that we encrypt (AES-256-GCM) before storing, plus basic public profile and repository names.",
          "Device and technical data: an anonymous device identifier, app version, browser type, IP address and timestamps, used to keep sessions secure, deliver messages to the right devices and prevent abuse.",
          "Call data: who called whom, when and for how long. The audio and video themselves are not recorded or stored.",
          "AI usage: prompts and the context you choose to include, sent to the AI provider to generate a response.",
          "Support: anything you send us by email.",
        ],
      },
      {
        h: "Why we use it",
        list: [
          "To provide the Service you asked for: delivering messages, syncing devices, connecting calls and showing your profile (performance of a contract / your consent).",
          "To keep Mercury safe: detecting spam, abuse and security incidents (legitimate interest / legal obligation).",
          "To fix bugs and improve performance using aggregated, de-identified measurements such as page load times (legitimate interest).",
          "To meet legal obligations, such as responding to valid orders from Indian authorities.",
        ],
        p: ["We do not sell your personal data and we do not show you advertising."],
      },
      {
        h: "Who processes it for us",
        list: [
          "Vercel Inc. — hosting of the website and API.",
          "Supabase Inc. — database, file storage and realtime infrastructure (region: Tokyo, Japan).",
          "Cloudflare, Inc. and Google LLC — network address discovery (STUN) and, when needed, encrypted call relay (TURN).",
          "AI model providers — only when you use AI features, and only the content you send.",
          "GitHub, Inc. — only when you connect your GitHub account.",
        ],
        p: [
          "These providers process data under contracts that limit use to providing their services to us. Because they operate globally, your data may be processed outside India, in countries not restricted by the Government of India, with appropriate safeguards.",
        ],
      },
      {
        h: "How long we keep it",
        list: [
          "Account and content: until you delete them or your account.",
          "Deleted content and accounts: removed from live systems immediately and from backups within 30 days.",
          "Security logs: up to 90 days.",
          "Copies held by other people (for example messages you sent them) stay in their conversations unless you delete those messages.",
        ],
      },
      {
        h: "Your rights",
        p: [
          `You can access, correct, export and delete your data. Most of this is self-serve in Settings; for anything else email ${E}. Under the DPDP Act you may also nominate another person to exercise your rights in the event of death or incapacity, and withdraw consent at any time. If you are in the EU/UK you also have the right to object, restrict processing and complain to your local supervisory authority. We reply within 30 days.`,
        ],
      },
      {
        h: "Children",
        p: [
          "Mercury is not directed at children under 13. For users under 18 we rely on the consent of a parent or guardian, do not track them for advertising, and do not knowingly process their data in ways likely to harm their well-being. If you believe a child has signed up without consent, email us and we will delete the account.",
        ],
      },
      {
        h: "Security",
        p: [
          "Sessions use secure, HttpOnly cookies that page scripts can't read. Traffic is encrypted with TLS, connected-account tokens are encrypted at rest, and the site enforces a strict Content Security Policy. No system is perfectly secure; if we learn of a breach affecting you we will notify you and the Data Protection Board of India as the law requires.",
        ],
      },
      {
        h: "Grievance Officer",
        p: [
          `In line with the Information Technology Act, 2000 and the rules under it, our Grievance Officer is ${LEGAL.operator}, reachable at ${E}. We acknowledge complaints within 24 hours and aim to resolve them within 15 days.`,
        ],
      },
      { h: "Changes", p: ["We will post any update here with a new effective date, and tell you in the app if the change is significant."] },
    ],
  },
  {
    id: "cookies",
    title: "Cookie & Storage Policy",
    short: "Cookies",
    summary: "The one cookie that keeps you signed in, and what the app stores on your device.",
    blocks: [
      {
        p: ["Mercury uses as little on-device storage as possible and no advertising or cross-site tracking cookies."],
      },
      {
        h: "Strictly necessary",
        list: [
          "__Host-mx_session — keeps you signed in. Secure, HttpOnly, SameSite=Lax, first-party only, expires after 30 days of inactivity or when you sign out.",
        ],
      },
      {
        h: "Local storage on your device",
        list: [
          "Preferences such as theme, density, sound and motion settings.",
          "A random device identifier, so messages and calls reach the right device.",
          "Drafts and a short offline cache of recent conversations so the app opens instantly.",
          "The version of the app you last saw, so we can show you what changed after an update.",
        ],
        p: [
          "None of this is used for advertising. Clearing your browser data or signing out removes it. Because the cookie above is strictly necessary for the Service to work, it doesn't need a consent banner.",
        ],
      },
    ],
  },
  {
    id: "acceptable-use",
    title: "Acceptable Use Policy",
    short: "Acceptable use",
    summary: "Things you can't do with Mercury, so it stays safe for everyone.",
    blocks: [
      {
        h: "You may not use Mercury to",
        list: [
          "Share child sexual abuse material or sexualise minors in any way. We report it to the authorities.",
          "Threaten, harass, stalk, dox or incite violence against anyone.",
          "Promote terrorism or violent extremism.",
          "Share intimate images of someone without their consent.",
          "Send spam, run scams or phishing, or impersonate people or organisations in a misleading way.",
          "Distribute malware, attack or probe systems you don't own, or try to get around our security or rate limits.",
          "Infringe someone else's copyright, trademark, privacy or other rights.",
          "Sell or facilitate illegal goods or services, including drugs and weapons.",
          "Use the device and terminal features against devices you don't own or don't have permission to control.",
          "Scrape, resell or bulk-collect data about other users.",
        ],
      },
      {
        h: "Enforcement",
        p: [
          `We may remove content, limit features or suspend accounts that break this policy, and cooperate with law enforcement where required. Report abuse from the message menu or by emailing ${E}.`,
        ],
      },
    ],
  },
  {
    id: "community",
    title: "Community Guidelines",
    short: "Community",
    summary: "How we'd like people to treat each other in chats, Docks and calls.",
    blocks: [
      {
        list: [
          "Be kind. Disagree with ideas, not people.",
          "Ask before adding people to groups or Docks, and respect it when someone leaves or blocks you.",
          "Keep private conversations private. Don't screenshot and share without consent.",
          "Dock owners set the tone for their space; moderators may remove messages or members who break the rules.",
          "Label sensitive content, and keep adult content out of spaces where minors may be present.",
          "If something feels wrong, use Report, Block or Mute — they're always one tap away.",
        ],
      },
    ],
  },
  {
    id: "copyright",
    title: "Copyright & Takedown",
    short: "Copyright",
    summary: "How to report content that infringes your copyright, and how to respond to a report.",
    blocks: [
      {
        p: [
          `If you believe content on Mercury infringes your copyright, email ${E} with: your contact details; the work you own; the exact link or message where the content appears; a statement that you believe in good faith the use isn't authorised; and a statement that the information is accurate and you are the owner or authorised to act for them.`,
          "We act on valid notices under the Information Technology Act, 2000 and the Copyright Act, 1957 (and the DMCA for US claims), usually within 36 hours, and tell the person who posted it. If you think your content was removed by mistake, reply with a counter-notice explaining why. Repeat infringers lose their accounts.",
        ],
      },
    ],
  },
  {
    id: "deletion",
    title: "Account & Data Deletion",
    short: "Delete data",
    summary: "How to export your data or delete your account, on any platform.",
    blocks: [
      {
        h: "Delete in the app",
        list: [
          "Open Settings → Account → Delete account, confirm your password, and your account is deleted immediately.",
          "Your profile, Docks you own, uploaded files and connected-account tokens are removed. Messages you sent in other people's conversations are removed too.",
          "Backups are purged within 30 days.",
        ],
      },
      {
        h: "Delete by email",
        p: [
          `Can't sign in? Email ${E} from the address on your account with the subject "Delete my account". We will confirm and delete it within 7 days.`,
        ],
      },
      {
        h: "Export",
        p: ["Settings → Account → Export data downloads your profile and messages as JSON."],
      },
    ],
  },
  {
    id: "security",
    title: "Security & Disclosure",
    short: "Security",
    summary: "How we protect your account, and how to report a vulnerability.",
    blocks: [
      {
        list: [
          "Sessions live in HttpOnly cookies, never in page-readable storage.",
          "A strict Content Security Policy and HSTS are enforced on every page.",
          "Connected-account tokens are encrypted at rest with AES-256-GCM.",
          "Dependencies are scanned on every change and secrets are scanned in our repositories.",
          "Desktop updates are cryptographically signed and verified before install.",
        ],
      },
      {
        h: "Report a vulnerability",
        p: [
          `Email ${E} with steps to reproduce. Please give us 90 days to fix it before public disclosure and don't access other people's data. We will acknowledge within 72 hours and credit you if you'd like.`,
        ],
      },
    ],
  },
];
