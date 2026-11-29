export interface OfferItem {
  id: string;
  title: string;
  href: string;
  img: string;
  objectPosition: string;
  alt: string;
  icon: string;
  visible: boolean;
  order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type EnquiryStatus = 'new' | 'contacted' | 'quoted' | 'closed';

export interface EnquiryItem {
  id: string;
  name: string;
  mobile: string;
  email?: string;
  cityState?: string;
  pinCode?: string;
  pcConfig?: string;
  budget?: string;
  message?: string;
  source: string;
  status: EnquiryStatus;
  note?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PageSeoEntry {
  title: string;
  description: string;
}

export type SeoPageKey =
  | 'home'
  | 'shop'
  | 'offers'
  | 'build'
  | 'videos'
  | 'track'
  | 'about'
  | 'contact'
  | 'product'
  | 'cart'
  | 'policies';

export interface BannerItem {
  id: string;
  title: string;
  alt: string;
  desktopImg: string;
  mobileImg: string;
  href: string;
  showOnHome: boolean;
  showOnOffersPage: boolean;
  startDate: string;
  endDate: string;
  enabled: boolean;
  order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SiteSettings {
  brandName: string;
  tagline: string;
  whatsappNumber: string;
  phones: string[];
  email: string;
  hours: string;
  footerAddressLines: string[];
  mapsQuery: string;
  mapsEmbedUrl: string;
  youtubeUrl: string;
  previewStartSeconds: number;
  previewSeconds: number;
  showOncePerSession: boolean;
  introVideoEnabled: boolean;
  cloudinaryCloudName: string;
  cloudinaryUploadPreset: string;
  seo: Record<SeoPageKey, PageSeoEntry>;
  updatedAt?: unknown;
}

export interface SpecialityItem {
  icon: string;
  title: string;
}

export interface StepItem {
  icon: string;
  title: string;
  text: string;
}

export interface FaqItem {
  q: string;
  a: string;
}

export interface HomeContent {
  announcementBar: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  finderEyebrow: string;
  finderTitle: string;
  finderDescription: string;
  finderPrimaryCta: string;
  finderSecondaryCta: string;
  finderProofPoints: string[];
  categoriesEyebrow: string;
  categoriesTitle: string;
  categoriesLinkText: string;
  bestEyebrow: string;
  bestTitle: string;
  bestSubtitle: string;
  dealsEyebrow: string;
  dealsTitle: string;
  dealsSubtitle: string;
  dealsLinkText: string;
  builderEyebrow: string;
  builderTitle: string;
  builderDescription: string;
  builderPrimaryCta: string;
  builderSecondaryCta: string;
  specialitiesEyebrow: string;
  specialitiesTitle: string;
  specialitiesDescription: string;
  specialities: SpecialityItem[];
  emiEyebrow: string;
  emiTitle: string;
  emiSubtitle: string;
  stepsEyebrow: string;
  stepsTitle: string;
  steps: StepItem[];
  brandsEyebrow: string;
  brandsTitle: string;
  recentEyebrow: string;
  recentTitle: string;
  faqEyebrow: string;
  faqTitle: string;
  faqSubtitle: string;
  faqClosingPrefix: string;
  faqClosingWaText: string;
  faqClosingContactText: string;
  faq: FaqItem[];
  ctaEyebrow: string;
  ctaTitle: string;
  ctaDescription: string;
  ctaPrimaryText: string;
  ctaSecondaryText: string;
  updatedAt?: unknown;
}

export interface AboutContent {
  eyebrow: string;
  heading: string;
  intro: string;
  storyParagraphs: string[];
  highlight1Title: string;
  highlight1Text: string;
  highlight2Title: string;
  highlight2Text: string;
  highlight3Badge: string;
  highlight3Title: string;
  highlight3Text: string;
  visionTitle: string;
  visionText: string;
  missionTitle: string;
  missionText: string;
  coreValuesEyebrow: string;
  coreValuesTitle: string;
  coreValues: SpecialityItem[];
  testSheetTitle: string;
  testSheetMeta: string;
  visitEyebrow: string;
  visitSuffix: string;
  updatedAt?: unknown;
}

export interface ContactContent {
  eyebrow: string;
  heading: string;
  intro: string;
  businessName: string;
  registrationLine: string;
  owner: string;
  gstin: string;
  addressTitle: string;
  addressLines: string[];
  phonesTitle: string;
  phones: string[];
  emailTitle: string;
  email: string;
  deliveryLine: string;
  socialHandle: string;
  formTitle: string;
  formNote: string;
  updatedAt?: unknown;
}

export interface OffersContent {
  eyebrow: string;
  heading: string;
  intro: string;
  closingLine: string;
  closingPrimaryCta: string;
  closingSecondaryCta: string;
  updatedAt?: unknown;
}

export interface SiteContentBundle {
  home: HomeContent;
  about: AboutContent;
  contact: ContactContent;
  offers: OffersContent;
}

export const SEO_PAGE_META: { key: SeoPageKey; label: string; path: string }[] = [
  { key: 'home', label: 'Home page', path: '/' },
  { key: 'shop', label: 'Shop page', path: '/shop' },
  { key: 'offers', label: 'Offers page', path: '/offers' },
  { key: 'build', label: 'Custom PC Builder page', path: '/build' },
  { key: 'videos', label: 'Tech Videos page', path: '/videos' },
  { key: 'track', label: 'Track Order page', path: '/track-order' },
  { key: 'about', label: 'About Us page', path: '/about' },
  { key: 'contact', label: 'Contact Us page', path: '/contact' },
  { key: 'product', label: 'Product details fallback', path: '/product' },
  { key: 'cart', label: 'Cart page', path: '/cart' },
  { key: 'policies', label: 'Policies page', path: '/policies' },
];

export const SHOP_FILTER_PRESETS: { label: string; href: string }[] = [
  { label: 'Biggest discounts (/shop?sort=discount)', href: '/shop?sort=discount' },
  { label: 'Budget prebuilt PCs (/shop?cat=prebuilt&sort=price-asc)', href: '/shop?cat=prebuilt&sort=price-asc' },
  { label: 'Gaming PCs (/shop?cat=prebuilt&use=gaming)', href: '/shop?cat=prebuilt&use=gaming' },
  { label: 'Video Editing PCs (/shop?cat=prebuilt&use=editing)', href: '/shop?cat=prebuilt&use=editing' },
  { label: 'Trading PCs (/shop?cat=prebuilt&use=trading)', href: '/shop?cat=prebuilt&use=trading' },
  { label: 'Office & Education PCs (/shop?cat=prebuilt&use=office)', href: '/shop?cat=prebuilt&use=office' },
  { label: 'All Prebuilt PCs (/shop?cat=prebuilt)', href: '/shop?cat=prebuilt' },
  { label: 'Laptops (/shop?cat=laptop)', href: '/shop?cat=laptop' },
  { label: 'All Components (/shop?group=parts)', href: '/shop?group=parts' },
  { label: 'All Peripherals (/shop?group=gear)', href: '/shop?group=gear' },
  { label: 'Office & Security (/shop?group=office)', href: '/shop?group=office' },
  { label: 'Graphics Cards (/shop?cat=gpu)', href: '/shop?cat=gpu' },
  { label: 'Monitors (/shop?cat=monitor)', href: '/shop?cat=monitor' },
  { label: 'Processors (/shop?cat=cpu)', href: '/shop?cat=cpu' },
  { label: 'Custom PC Builder (/build)', href: '/build' },
];

export const BANNER_LINK_PRESETS: { label: string; href: string }[] = [
  { label: 'Offers & Deals page (/offers)', href: '/offers' },
  ...SHOP_FILTER_PRESETS,
];

export const DEFAULT_BANNERS: BannerItem[] = [];

export const OFFER_ICON_OPTIONS = [
  { id: 'tag', label: 'Price Tag' },
  { id: 'gamepad', label: 'Gamepad' },
  { id: 'monitor', label: 'Monitor / Setup' },
  { id: 'bolt', label: 'Lightning / Special' },
  { id: 'cpu', label: 'Processor / Parts' },
  { id: 'clock', label: 'Limited Time' },
  { id: 'laptop', label: 'Laptop / Online' },
  { id: 'tower', label: 'PC Tower' },
];

export const DEFAULT_OFFERS: OfferItem[] = [
  {
    id: 'offer-budget-pc',
    title: 'Budget PC Deals',
    href: '/shop?cat=prebuilt&sort=price-asc',
    img: '/src/assets/images/cat_workstation_setup_1795498052574.jpg',
    objectPosition: '80% 72%',
    alt: 'Compact tidy desktop PC setup on a dark desk',
    icon: 'tag',
    visible: true,
    order: 0,
  },
  {
    id: 'offer-gaming-pc',
    title: 'Gaming PC Offers',
    href: '/shop?cat=prebuilt&use=gaming',
    img: '/src/assets/images/cat_prebuilt_tower_1795498053238.jpg',
    objectPosition: '50% 42%',
    alt: 'Glowing RGB gaming PC tower on a dark stone stand',
    icon: 'gamepad',
    visible: true,
    order: 1,
  },
  {
    id: 'offer-complete-setup',
    title: 'Complete Computer Setup Deals',
    href: '/shop?cat=prebuilt',
    img: '/src/assets/images/hero_showcase_pcs_1795498052485.jpg',
    objectPosition: '50% 55%',
    alt: 'Complete computer setup with monitors, keyboard, mouse and PCs on a dark desk',
    icon: 'monitor',
    visible: true,
    order: 2,
  },
  {
    id: 'offer-festival-special',
    title: 'Festival Special Offers',
    href: '/shop?sort=discount',
    img: '/src/assets/images/offers/festival_special_offers.jpg',
    objectPosition: '50% 50%',
    alt: 'Desktop PC setup illuminated by warm festive lights',
    icon: 'bolt',
    visible: true,
    order: 3,
  },
  {
    id: 'offer-components',
    title: 'Computer Components Offers',
    href: '/shop?group=parts',
    img: '/src/assets/images/cat_pc_components_1795498053492.jpg',
    objectPosition: '50% 50%',
    alt: 'Graphics card, motherboard, RAM modules and NVMe SSDs on dark stone',
    icon: 'cpu',
    visible: true,
    order: 4,
  },
  {
    id: 'offer-limited-discounts',
    title: 'Limited-Time Discounts',
    href: '/shop?sort=discount',
    img: '/src/assets/images/cat_gpu_case_hardware_1795498714139.jpg',
    objectPosition: '50% 55%',
    alt: 'Close-up of PC graphics card, chassis and power supply',
    icon: 'clock',
    visible: true,
    order: 5,
  },
  {
    id: 'offer-exclusive-online',
    title: 'Exclusive Online Deals',
    href: '/shop?sort=discount',
    img: '/src/assets/images/offers/exclusive_online_deals.jpg',
    objectPosition: '50% 50%',
    alt: 'Laptop and desktop PC side by side on a dark desk',
    icon: 'laptop',
    visible: true,
    order: 6,
  },
];

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  brandName: 'Computer Galaxy',
  tagline: 'Gaming, editing, trading and office PCs, built and delivered.',
  whatsappNumber: '917014443922',
  phones: ['+91 7014443922', '+91 8852834882', '+91 7425961962'],
  email: 'computergalaxysirohi@gmail.com',
  hours: 'Every day, 10 AM to 6 PM',
  footerAddressLines: [
    'Shop No. 26–33, Iskon Plaza, Near Weblink Computer',
    'Sirohi – 307001, Rajasthan, India',
  ],
  mapsQuery: 'Iskon Plaza, Near Weblink Computer, Sirohi 307001, Rajasthan, India',
  mapsEmbedUrl: '',
  youtubeUrl: 'https://www.youtube.com/watch?v=FoTHBvSVRA4',
  previewStartSeconds: 0,
  previewSeconds: 25,
  showOncePerSession: true,
  introVideoEnabled: true,
  cloudinaryCloudName: '',
  cloudinaryUploadPreset: '',
  seo: {
    home: {
      title: 'Computer Galaxy | Custom PCs, Gaming PCs & Workstations',
      description:
        'Computer Galaxy: custom-built computers, gaming PCs, professional workstations, laptops, components and accessories. Genuine products, trusted service.',
    },
    shop: {
      title: 'Shop | Computer Galaxy',
      description:
        'Browse prebuilt PCs, components, peripherals and office gear. Filter by category, price and brand.',
    },
    offers: {
      title: 'Offers & Deals | Computer Galaxy',
      description:
        'Discover our latest computer offers, gaming PC deals, budget computer setups and special discounts.',
    },
    build: {
      title: 'Build your own PC | Computer Galaxy',
      description:
        'Pick every part of your PC. The builder checks that the parts fit together and estimates the power supply you need.',
    },
    videos: {
      title: 'Tech Videos | Computer Galaxy',
      description:
        'PC build showcases, hardware walkthroughs, stress-testing demos and buyer guides.',
    },
    track: {
      title: 'Track Order | Computer Galaxy',
      description:
        'Check the build, stress-test and shipping status of your order using your order number.',
    },
    about: {
      title: 'About Us | Computer Galaxy',
      description:
        'Computer Galaxy is a GST-registered computer sales, custom PC building and computer service business in Sirohi, Rajasthan, India.',
    },
    contact: {
      title: 'Contact Us | Computer Galaxy',
      description:
        'Contact Computer Galaxy for custom PC builds, gaming computers, computer components, quotations, product enquiries and technical support.',
    },
    product: {
      title: 'Product | Computer Galaxy',
      description: 'Product details, specifications and price.',
    },
    cart: {
      title: 'Cart | Computer Galaxy',
      description: 'Review your cart, add delivery details and place your order.',
    },
    policies: {
      title: 'Policies | Computer Galaxy',
      description: 'Shipping, returns and refunds, warranty, privacy and terms of use.',
    },
  },
};

export const DEFAULT_HOME_CONTENT: HomeContent = {
  announcementBar:
    'Genuine & Quality Products  ·  GST Invoice Available  ·  All India Delivery Available  ·  Product Warranty & Support',
  heroEyebrow: 'POWERFUL PERFORMANCE · GENUINE PRODUCTS · TRUSTED SERVICE',
  heroTitle: 'Build Your Dream PC with Computer Galaxy',
  heroSubtitle:
    'Welcome to Computer Galaxy, your trusted destination for custom-built computers, gaming PCs, professional workstations, laptops, computer components and accessories.',
  heroPrimaryCta: 'Shop Now',
  heroSecondaryCta: 'Build Your Custom PC',
  finderEyebrow: 'PC Finder',
  finderTitle: 'Find the right PC for your requirements and budget',
  finderDescription:
    'We provide customized computer solutions for gaming, education, office work, trading, video editing, programming and professional applications according to your requirements and budget.',
  finderPrimaryCta: 'Explore Latest Offers',
  finderSecondaryCta: 'Get a Quotation',
  finderProofPoints: [
    'Genuine & Quality Products',
    'Customized Intel & AMD PC Builds',
    'Product Warranty & Support',
  ],
  categoriesEyebrow: 'Collections',
  categoriesTitle: 'Shop by category',
  categoriesLinkText: 'See every product',
  bestEyebrow: 'Most Popular',
  bestTitle: 'Best sellers',
  bestSubtitle: 'The builds and parts people buy most.',
  dealsEyebrow: 'Limited Offers',
  dealsTitle: 'Latest Offers',
  dealsSubtitle: 'In-stock products with the largest price cuts.',
  dealsLinkText: 'Explore Latest Offers',
  builderEyebrow: 'Custom PC Builder',
  builderTitle: 'Customized Intel & AMD PC Builds',
  builderDescription:
    'Pick a processor, board, memory and more. The builder checks that the parts fit together and estimates the power supply you need.',
  builderPrimaryCta: 'Build Your Custom PC',
  builderSecondaryCta: 'Get a Quotation',
  specialitiesEyebrow: 'Why Computer Galaxy',
  specialitiesTitle: 'Our Specialities',
  specialitiesDescription:
    'From affordable budget computers to high-performance gaming and professional workstations, we focus on quality, performance and customer satisfaction.',
  specialities: [
    { icon: 'checkcircle', title: 'Genuine & Quality Products' },
    { icon: 'cpu', title: 'Customized Intel & AMD PC Builds' },
    { icon: 'tag', title: 'Competitive & Transparent Pricing' },
    { icon: 'receipt', title: 'GST Invoice Available' },
    { icon: 'wrench', title: 'Professional Assembly & Testing' },
    { icon: 'shield', title: 'Product Warranty & Support' },
    { icon: 'box', title: 'Safe & Secure Packaging' },
    { icon: 'truck', title: 'All India Delivery Available' },
    { icon: 'headset', title: 'After-Sales Customer Support' },
  ],
  emiEyebrow: 'Flexible Monthly Plans',
  emiTitle: 'Split the cost',
  emiSubtitle: 'Check the monthly amount before you decide.',
  stepsEyebrow: 'How It Works',
  stepsTitle: 'From cart to your desk',
  steps: [
    { icon: 'cart', title: 'Order', text: 'Order online, or confirm on WhatsApp.' },
    { icon: 'wrench', title: 'Assembly', text: 'Parts go in with tidy cable routing.' },
    { icon: 'bolt', title: 'Stress test', text: 'Heat, stability and speed are checked.' },
    { icon: 'box', title: 'Packing', text: 'Foam, straps and a second box.' },
    { icon: 'truck', title: 'Delivery', text: 'A tracked courier brings it to you.' },
  ],
  brandsEyebrow: 'Trusted Hardware',
  brandsTitle: 'Brands we stock',
  recentEyebrow: 'Your History',
  recentTitle: 'Recently viewed',
  faqEyebrow: 'Help Center',
  faqTitle: 'Questions people ask',
  faqSubtitle: 'Not here? Message us and we will answer.',
  faqClosingPrefix: 'Still have questions?',
  faqClosingWaText: 'Message us on WhatsApp',
  faqClosingContactText: 'visit the contact page',
  faq: [
    {
      q: 'Do you deliver across India?',
      a: 'Yes. We ship with tracked couriers and damage-proof packing. Delivery time depends on your pincode and is shown at checkout.',
    },
    {
      q: 'Can I pay in EMI?',
      a: 'Yes. Credit card EMI and no-card EMI options are available on most PCs. Tenure and approval depend on your bank or EMI partner.',
    },
    {
      q: 'Can I change the parts in a prebuilt PC?',
      a: 'Yes. Message us on WhatsApp with what you want to change, or use the custom build page to pick every part yourself.',
    },
    {
      q: 'How does the warranty work?',
      a: 'Parts carry the brand warranty. If something fails, contact us with your invoice and we will guide you through the claim.',
    },
    {
      q: 'What is your return policy?',
      a: 'Replace this answer with your own return and refund rules, and link to the full policy page.',
    },
    {
      q: 'Can I visit the store?',
      a: 'Yes. See the address and opening hours at the bottom of this page.',
    },
    {
      q: 'Do you give a GST invoice?',
      a: 'Yes. Add your GST number at checkout. For office or bulk orders, message us on WhatsApp for a quote.',
    },
  ],
  ctaEyebrow: 'Talk To A Builder',
  ctaTitle: 'Not sure which PC to pick?',
  ctaDescription:
    'Tell us your requirements and budget. We will suggest a build and send you a quotation on WhatsApp.',
  ctaPrimaryText: 'Get a Quotation',
  ctaSecondaryText: 'Track Your Order',
};

export const DEFAULT_ABOUT_CONTENT: AboutContent = {
  eyebrow: 'ABOUT US',
  heading: 'Welcome to Computer Galaxy',
  intro:
    'Computer Galaxy is a GST-registered computer sales, custom PC building and computer service business located in Sirohi, Rajasthan, India.',
  storyParagraphs: [
    'We specialize in custom-built computers, gaming PCs, laptops, professional workstations, computer hardware, accessories, repair services and system upgrades.',
    'Our goal is to provide customers with genuine computer products, reliable performance, competitive prices and professional technical guidance.',
    'We understand that every customer has different requirements. Therefore, we offer customized computer configurations based on individual budgets, applications and performance needs.',
    'Every custom-built PC is professionally assembled and tested before dispatch.',
    'Through our official technology brand, WeblinkitTech, we share computer knowledge, technology tips, PC buying guides, product reviews and custom PC build videos on YouTube, Facebook and Instagram.',
  ],
  highlight1Title: 'Curated PCs & parts',
  highlight1Text:
    'Prebuilt desktops, processors, graphics cards, monitors and office hardware ready to order.',
  highlight2Title: 'Purpose-built PC lines',
  highlight2Text:
    'Tuned for gaming, video editing, multi-screen trading, and everyday office or study workloads.',
  highlight3Badge: '6-point',
  highlight3Title: 'Pre-dispatch bench check',
  highlight3Text:
    'Every assembled system passes CPU, GPU, memory, SSD, airflow and cable-routing verification.',
  visionTitle: 'Our Vision',
  visionText:
    'To establish Computer Galaxy as a trusted and recognized computer technology brand through quality products, innovation, customer satisfaction and long-term relationships.',
  missionTitle: 'Our Mission',
  missionText:
    'To provide reliable, affordable and high-performance computer solutions with genuine products, transparent pricing and professional customer service across India.',
  coreValuesEyebrow: 'Core Values',
  coreValuesTitle: 'Our Core Values',
  coreValues: [
    { icon: 'heart', title: 'Customer Satisfaction' },
    { icon: 'checkcircle', title: 'Quality & Reliability' },
    { icon: 'shield', title: 'Honesty & Transparency' },
    { icon: 'headset', title: 'Professional Service' },
    { icon: 'bolt', title: 'Continuous Innovation' },
    { icon: 'star', title: 'Long-Term Customer Trust' },
  ],
  testSheetTitle: 'Sample stress-test sheet',
  testSheetMeta: 'Every custom and prebuilt PC gets its own signed sheet before packing.',
  visitEyebrow: 'Visit Or Talk To Us',
  visitSuffix: 'Storefront',
};

export const DEFAULT_CONTACT_CONTENT: ContactContent = {
  eyebrow: 'CONTACT US',
  heading: 'We Are Here to Help You',
  intro:
    'Contact Computer Galaxy for custom PC builds, gaming computers, computer components, quotations, product enquiries and technical support.',
  businessName: 'COMPUTER GALAXY',
  registrationLine: 'GST Registered Firm',
  owner: 'Owner: Ravi Kumar',
  gstin: 'GSTIN: 08BYFPP8432H1Z3',
  addressTitle: 'Our Store Address:',
  addressLines: [
    'Shop No. 26, 27, 28, 29, 30, 31, 32 & 33,',
    'Iskon Plaza, Near Weblink Computer,',
    'Sirohi – 307001, Rajasthan, India.',
  ],
  phonesTitle: 'Call & WhatsApp:',
  phones: ['+91 7014443922', '+91 8852834882', '+91 7425961962'],
  emailTitle: 'Email:',
  email: 'computergalaxysirohi@gmail.com',
  deliveryLine: 'Delivery: All India Delivery Available',
  socialHandle: 'YouTube | Facebook | Instagram: @weblinkittech',
  formTitle: 'Contact Form',
  formNote: 'After you press Submit Enquiry, choose WhatsApp or email to send it to us.',
};

export const DEFAULT_OFFERS_CONTENT: OffersContent = {
  eyebrow: 'OFFERS & DEALS',
  heading: 'Best PC Deals. Maximum Value.',
  intro:
    'Discover our latest computer offers, gaming PC deals, budget computer setups and special discounts.',
  closingLine: 'Explore Latest Offers & Book Your PC Today',
  closingPrimaryCta: 'Explore Latest Offers',
  closingSecondaryCta: 'Get a Quotation',
};

export const DEFAULT_SITE_CONTENT: SiteContentBundle = {
  home: DEFAULT_HOME_CONTENT,
  about: DEFAULT_ABOUT_CONTENT,
  contact: DEFAULT_CONTACT_CONTENT,
  offers: DEFAULT_OFFERS_CONTENT,
};
