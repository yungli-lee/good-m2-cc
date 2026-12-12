-- Expand the existing allowlist. No changes to event rows, grants, RLS, or real-price data.
begin;
set local lock_timeout = '3s';

alter table public.analytics_events
  drop constraint if exists analytics_events_event_name_check,
  add constraint analytics_events_event_name_check check (
    event_name in (
      'property_view', 'property_search', 'knowledge_view', 'line_click',
      'phone_click', 'inquiry_submit', 'featured_property_click', 'share_click',
      'media_view', 'admin_login', 'person_created',
      'page_view', 'view_property', 'view_property_media', 'view_knowledge',
      'search_property', 'filter_property', 'open_map', 'share_property',
      'use_calculator', 'click_line', 'click_phone', 'start_inquiry',
      'submit_inquiry', 'inquiry_created', 'real_price_search'
    )
  ) not valid;

commit;
