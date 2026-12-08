// The first 20 hubs on the Phase 2 hub template (ChatGPT visibility playbook,
// docs/chatgpt-visibility-playbook.md): an "Open ..." H1, a question H2 over
// the bid table, the buyer types sentence and ItemList JSON-LD
// (components/bids/HubPage.astro).
//
// Chosen as the hubs with the most sessions that started on them from ChatGPT
// or Google, Nov 8 to Dec 7, 2026 (PostHog project 481080; ties broken by
// ChatGPT sessions). The playbook compares these 20 two weeks before and after
// the change. Step 3 puts every hub on the template and deletes this list.
export const PHASE2_HUBS: ReadonlySet<string> = new Set([
  '/bids/construction/',
  '/bids/staffing/',
  '/bids/landscaping/north-carolina/',
  '/bids/janitorial/florida/',
  '/bids/training/',
  '/bids/janitorial/',
  '/bids/landscaping/missouri/',
  '/bids/landscaping/',
  '/bids/janitorial/massachusetts/',
  '/bids/food-service/massachusetts/',
  '/bids/landscaping/new-york/',
  '/bids/janitorial/north-carolina/',
  '/bids/it-services/',
  '/bids/accounting/',
  '/bids/construction/minnesota/',
  '/bids/security/california/',
  '/bids/marketing/',
  '/bids/hvac/south-carolina/',
  '/bids/painting/',
  '/bids/construction/maryland/',
]);
