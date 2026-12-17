// Public configuration. The anon key is public by design: all writes go through
// database functions that check phase, ownership and the moderator password.
window.WSC_CONFIG = {
  SUPABASE_URL: "https://khfcswcqprmvzbnzrwnt.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtoZmNzd2NxcHJtdnpibnpyd250Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyNDY2NjUsImV4cCI6MjExMjgyMjY2NX0.2kABKE2D04wFrR1-pvUdfByS3RsDDRaAMc9hJKErrkA",
  // Base URL printed in the QR codes and NFC tags of the cards
  BASE_URL: "https://felipevargassage.github.io/WSC2027/",
  EVENT_TITLE: "Beyond the Discount",
  EVENT_TAGLINE: "Selling Value, Creating Urgency, and Winning Without Discounts",
  SPEAKERS: "Liz Stringer - Veronica Montano",
  WORKSHOP: "Tales from the Field",
  EVENT_SUB: "WSC 2027",
  // Presentation slides exported from the PowerPoint (assets/slides/s01.jpg ... and thumbnails t01.jpg ...)
  SLIDES: 14
};
