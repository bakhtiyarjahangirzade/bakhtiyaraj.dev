create table dq_private.lounges(
 id text primary key, version integer not null default 1,
 body jsonb not null check(octet_length(body::text)<160000),
 expires timestamptz not null default now()+interval '12 hours'
);
alter table dq_private.lounges enable row level security;
revoke all on dq_private.lounges from public,anon,authenticated;
create index lounge_expiry on dq_private.lounges(expires);
create table dq_private.lounge_limits(
 k text primary key, n int not null, until_at timestamptz not null
);
alter table dq_private.lounge_limits enable row level security;
revoke all on dq_private.lounge_limits from public,anon,authenticated;
create function public.dq_store(k text, rev int, payload jsonb, source_hash text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r dq_private.lounges; hits int;
begin
 if rev<=0 then
 insert into dq_private.lounge_limits values(source_hash,1,now()+interval '1 minute')
 on conflict on constraint lounge_limits_pkey do update set n=case when lounge_limits.until_at<now() then 1 else lounge_limits.n+1 end,
 until_at=case when lounge_limits.until_at<now() then now()+interval '1 minute' else lounge_limits.until_at end
 returning n into hits;
 if hits>240 then return jsonb_build_object('busy',true);end if;
 end if;
 if rev=-1 then
 select * into r from dq_private.lounges where id=k and expires>now();
 elsif rev=0 then
 insert into dq_private.lounges(id,body) values(k,payload) on conflict do nothing returning * into r;
 elsif payload is null then
 delete from dq_private.lounges where id=k and version=rev returning * into r;
 else
 update dq_private.lounges set version=version+1,body=payload where id=k and version=rev and expires>now() returning * into r;
 end if;
 if not found then return null;end if;
 return jsonb_build_object('rev',r.version,'body',r.body,'expires',r.expires);
end $$;
revoke all on function public.dq_store(text,int,jsonb,text) from public,anon,authenticated;
grant execute on function public.dq_store(text,int,jsonb,text) to service_role;
select cron.schedule('dq-lounge-expire','*/10 * * * *',$job$
 delete from dq_private.lounges where expires<=now();
 delete from dq_private.lounge_limits where until_at<=now();
$job$);
