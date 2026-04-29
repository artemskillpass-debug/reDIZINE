-- Добавление колонок event_type и status в таблицу training_events

alter table public.training_events
  add column if not exists event_type text,
  add column if not exists status text default 'pending' check (status in ('pending', 'confirmed', 'cancelled'));

-- Создание индекса для event_type для быстрого поиска по типу события
create index if not exists idx_training_events_event_type on public.training_events(event_type);

-- Комментарии к колонкам
comment on column public.training_events.event_type is 'Тип мероприятия: Инструктаж, Мероприятие, Обучение, Совещание, Экзамен, Общее';
comment on column public.training_events.status is 'Статус мероприятия: pending (ожидает подтверждения), confirmed (подтверждено), cancelled (отменено)';





















