create table dq_private.postcards(
 id bigint generated always as identity primary key,
 a uuid,b uuid, sender uuid not null, kind text not null,
 body text not null check(length(body) between 1 and 600),
 sent timestamptz not null default now(),reveal timestamptz not null default now(),
 approved boolean not null default false,
 foreign key(a,b) references dq_private.links(a,b) on delete cascade,
 check(sender in (a,b))
);
create index postcards_pair on dq_private.postcards(a,b,sent desc);
alter table dq_private.postcards enable row level security;
revoke all on dq_private.postcards from public,anon,authenticated;
alter table dq_private.players add column visible_until timestamptz;
alter table dq_private.links add column first_played date,add column last_week date[] not null default '{}';
create function dq_private.dq_playday() returns trigger language plpgsql set search_path='' as $$
begin
 if new.matches>old.matches then
 new.first_played=coalesce(old.first_played,new.last_day);
 new.last_week=array(select d from unnest(array_append(old.last_week,new.last_day)) d where d>=new.last_day-6);
 end if;
 return new;
end $$;
create trigger dq_playday before update of matches on dq_private.links for each row execute function dq_private.dq_playday();
create table dq_private.flags(id bigint generated always as identity primary key, actor uuid not null references auth.users(id) on delete cascade,nick text,reason text,reported timestamptz default now());
alter table dq_private.flags enable row level security;
revoke all on dq_private.flags from public,anon,authenticated;
create function public.drop_pair(peer_code text,op text default 'list',val text default '',n bigint default 0)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); other_id uuid; x uuid; y uuid; dt date:=(now() at time zone 'Asia/Baku')::date; boundary timestamptz:=dt::timestamp at time zone 'Asia/Baku'; both_done boolean;
begin
 if u is null then raise exception 'login';end if;
 if op='report' then
 if length(trim(peer_code)) not between 1 and 22 or length(trim(val)) not between 3 and 300 or (select count(*) from dq_private.flags where actor=u and reported>now()-interval '1 day')>=10 then raise exception 'limit';end if;
 insert into dq_private.flags(actor,nick,reason) values(u,peer_code,val);return '{}'::jsonb;
 end if;
 select uid into other_id from dq_private.players where code=upper(trim(peer_code));
 x=least(u,other_id);y=greatest(u,other_id);
 perform 1 from dq_private.links where a=x and b=y and accepted for update;
 if not found or other_id is null or u=other_id then raise exception 'friend';end if;
 if op in ('daily','letter','invite','memory','alias') then
 if val is null or length(trim(val)) not between 1 and 600 or n is null or n not between 0 and 365 or (select count(*) from dq_private.postcards where a=x and b=y and sender=u and sent>=boundary)>79 then raise exception 'invalid';end if;
 if op='invite' and val !~ '^[a-f0-9-]{36}$' then raise exception 'invalid';end if;
 if op='daily' and exists(select from dq_private.postcards where a=x and b=y and kind='daily' and sent>=boundary and sender=u) then raise exception 'once';end if;
 if op='alias' then delete from dq_private.postcards where a=x and b=y and kind='alias' and sender=u;end if;
 insert into dq_private.postcards(a,b,sender,kind,body,reveal) values(x,y,u,op,trim(val),now()+make_interval(days=>case when op='letter' then n::int else 0 end));
 elsif op='delete' then delete from dq_private.postcards where id=n and a=x and b=y and (sender=u or kind<>'daily');
 elsif op='approve' then update dq_private.postcards set approved=true where id=n and a=x and b=y and sender=other_id and kind='memory';
 elsif op='online' then update dq_private.players set visible_until=now()+interval '5 minutes' where uid=u;
 elsif op='offline' then update dq_private.players set visible_until=null where uid=u;
 elsif op is distinct from 'list' then raise exception 'op';
 end if;
 both_done=(select count(distinct sender)=2 from dq_private.postcards where a=x and b=y and kind='daily' and sent>=boundary);
 return (select jsonb_build_object('day',dt,'both',both_done,'first',first_played,'week',(select count(*) from unnest(last_week) d where d>=dt-6),
 'active',(select visible_until>now() from dq_private.players where uid=other_id),
 'items',coalesce((select jsonb_agg(j order by z desc) from (
 select id z,jsonb_build_object('id',id,'kind',kind,'mine',sender=u,'ok',approved,'date',reveal,
 'text',case when sender=u or (reveal<=now() and (kind<>'daily' or both_done)) then body end) j
 from dq_private.postcards where a=x and b=y and (kind<>'daily' or sent>=boundary) and (kind<>'invite' or sent>now()-interval '12 hours')
 order by id desc limit 160) q),'[]'::jsonb)) from dq_private.links where a=x and b=y);
end $$;
revoke all on function public.drop_pair(text,text,text,bigint) from public,anon,authenticated;
grant execute on function public.drop_pair(text,text,text,bigint) to authenticated;
select cron.schedule('dq-postcards-expire','21 3 * * *',$job$
 delete from dq_private.postcards where (kind='daily' and sent<now()-interval '2 days') or (kind='invite' and sent<now()-interval '12 hours') or (kind='memory' and not approved and sent<now()-interval '7 days');
 delete from dq_private.flags where reported<now()-interval '30 days';
$job$);
