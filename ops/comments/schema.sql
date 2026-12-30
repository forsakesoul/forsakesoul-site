begin;
create table public.article_comments (
 id uuid primary key default gen_random_uuid(),
 article text not null check (article ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(article)<=90),
 user_id uuid not null references auth.users(id) on delete cascade,
 body text not null check (length(btrim(body)) between 1 and 1000 and body ~ '[^[:space:]]'),
 created_at timestamptz not null default now(),
 approved boolean not null default false
);
alter table public.article_comments enable row level security;
revoke all on public.article_comments from public,anon,authenticated;
create index comments_thread on public.article_comments(article,created_at desc,id) where approved;
create index comments_author on public.article_comments(user_id,created_at desc);

-- Expose no email, OAuth profile or stable account identifier.
create function public.read_comments(thread text, page_no int default 0)
returns table(body text, created_at timestamptz)
language sql stable security definer set search_path='' as $$
 select c.body,c.created_at from public.article_comments c
 where c.article=thread and c.approved
 order by c.created_at desc,c.id limit 21 offset (least(greatest(page_no,0),1000)*20)
$$;
create function public.submit_comment(thread text, message text)
returns void language plpgsql security definer set search_path='' as $$
declare uid uuid := auth.uid();
begin
 if uid is null or not exists(select from auth.identities i where i.user_id=uid and i.provider in ('github','google','apple'))
 then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 if exists(select from public.article_comments c where c.user_id=uid and c.created_at>now()-interval '60 seconds')
 or (select count(*) from public.article_comments c where c.user_id=uid and c.created_at>now()-interval '1 day')>=10
 then raise exception 'rate_limited'; end if;
 insert into public.article_comments(article,user_id,body) values(thread,uid,btrim(message));
end $$;
revoke all on function public.read_comments(text,int),public.submit_comment(text,text) from public,anon,authenticated;
grant execute on function public.read_comments(text,int) to anon,authenticated;
grant execute on function public.submit_comment(text,text) to authenticated;
notify pgrst, 'reload schema';
commit;
