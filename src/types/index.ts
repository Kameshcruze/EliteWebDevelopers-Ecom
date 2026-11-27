export type UserRole = 'owner' | 'editor' | 'staff' | 'customer';

export type AdminRole = 'owner' | 'editor' | 'staff';

export interface AdminAccount {
  id: string;
  login_id: string;
  full_name: string;
  role: AdminRole;
  active: boolean;
  locked_until: string | null;
  created_at: string;
  updated_at: string;
}

export type OrderStatus =
  | 'awaiting_verification'
  | 'paid'
  | 'packed'
  | 'shipped'
  | 'out_for_delivery'
  | 'delivered'
  | 'rejected'
  | 'cancelled';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: UserRole;
  avatar_url: string | null;
  saved_address?: DeliveryAddress | null;
  created_at: string;
}

export interface SiteSettings {
  id: string;
  business_name: string;
  short_description: string;
  social_links: string;
  industry: string;
  logo_url: string | null;
  primary_color: string;
  announcement_text: string;
  announcement_enabled: boolean;
  // UPI QR Payment settings
  upi_enabled: boolean;
  upi_qr_url: string | null;
  upi_id: string;
  upi_payee_name: string;
  upi_instruction: string;
  require_payment_screenshot: boolean;
  require_utr: boolean;
  // Checkout fields
  require_mobile: boolean;
  require_full_address: boolean;
  require_pin: boolean;
  show_email_optional: boolean;
  // Notifications & WhatsApp
  owner_whatsapp: string;
  show_whatsapp_on_orders: boolean;
  // Shipping & tax
  flat_shipping_amount: number | null;
  free_shipping_above: number | null;
  gst_number: string;
  // Contact details
  shop_address: string;
  contact_phone: string;
  contact_email: string;
  shop_hours: string;
  map_embed_url: string | null;
  // SEO
  seo_title: string;
  seo_description: string;
  updated_at: string;
}

export type HomepageSectionType =
  | 'hero'
  | 'categories'
  | 'featured_products'
  | 'offer_banner'
  | 'testimonials'
  | 'brand_logos'
  | 'newsletter'
  | 'footer';

export interface HeroSlide {
  id: string;
  headline: string;
  supporting_text: string;
  button_label: string;
  button_link: string;
  secondary_label?: string;
  secondary_link?: string;
  image_url: string | null;
}

export interface TestimonialItem {
  id: string;
  text: string;
  author: string;
}

export interface HomepageSection {
  id: string;
  type: HomepageSectionType;
  label: string;
  enabled: boolean;
  sort_order: number;
  config: Record<string, unknown>;
}

export interface MenuItem {
  id: string;
  label: string;
  url: string;
}

export interface SiteMenu {
  id: string;
  location: 'header' | 'footer_shop' | 'footer_help' | 'footer_company';
  title: string;
  items: MenuItem[];
}

export interface PageSectionBlock {
  heading: string;
  body: string;
}

export interface AboutValueCard {
  title: string;
  description: string;
}

export interface SitePage {
  id: string;
  slug: 'about' | 'privacy' | 'terms' | 'shipping' | 'refund' | string;
  title: string;
  updated_label: string;
  hero_image_url?: string | null;
  intro_paragraphs?: string[];
  value_cards?: AboutValueCard[];
  sections: PageSectionBlock[];
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  image_url: string | null;
  sort_order: number;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  specifications: string;
  shipping_returns: string;
  images: string[];
  price: number | null;
  price_label: string;
  mrp: number | null;
  mrp_label: string;
  sku: string;
  stock: number;
  low_stock_threshold: number;
  sizes: string[];
  colors: string[];
  visible: boolean;
  featured: boolean;
  on_sale: boolean;
  category_id: string;
  seo_title: string;
  meta_description: string;
  created_at: string;
}

export interface CartItem {
  product_id: string;
  name: string;
  price: number | null;
  price_label: string;
  size: string;
  color: string;
  quantity: number;
  image_url: string | null;
}

export interface DeliveryAddress {
  full_name: string;
  mobile: string;
  email: string;
  address_line_1: string;
  area_landmark: string;
  city: string;
  state: string;
  pin_code: string;
}

export interface OrderItem {
  product_id: string;
  product_name: string;
  variant: string;
  quantity: number;
  unit_price: number | null;
  unit_price_label: string;
}

export interface OrderTimelineEntry {
  status: string;
  label: string;
  timestamp: string | null;
  note?: string;
}

export interface Order {
  id: string;
  order_no: string;
  user_id: string | null;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  address_line_1: string;
  area_landmark: string;
  city: string;
  state: string;
  pin_code: string;
  items: OrderItem[];
  subtotal: number | null;
  shipping: number | null;
  discount: number | null;
  total: number | null;
  total_label: string;
  coupon_code: string | null;
  utr: string;
  payment_proof_path: string | null;
  payment_proof_preview_url?: string | null;
  status: OrderStatus;
  courier: string;
  tracking_id: string;
  created_at: string;
  created_label: string;
  verified_at: string | null;
  packed_at: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
}

export interface Coupon {
  id: string;
  code: string;
  discount_type: 'percent' | 'fixed' | 'free_shipping';
  discount_value: number;
  display_label: string;
  min_order: number;
  expires_at: string;
  active: boolean;
}

export interface Banner {
  id: string;
  name: string;
  image_url: string | null;
  link_url: string;
  active: boolean;
}

export interface AuditLogEntry {
  id: string;
  actor_name: string;
  action_summary: string;
  entity_type: 'homepage_sections' | 'site_settings' | 'pages' | 'menus';
  previous_snapshot: unknown;
  created_at: string;
  reverted?: boolean;
}

export interface EditorSession {
  id: string;
  user_id: string;
  expires_at: string;
  last_activity_at: string;
}
