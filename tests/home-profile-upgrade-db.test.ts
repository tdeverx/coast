import { expect, test } from 'bun:test';
import { readdir } from 'node:fs/promises';

const enabled = process.env.COAST_DB_TEST === '1';

test.skipIf(!enabled)('the upgrade leaves each account in one home and keeps every earlier link and image', async () => {
  // Start from the previous release's schema, in a database of its own.
  const name = `coast_upgrade_${crypto.randomUUID().replaceAll('-','')}`;
  const url = new URL(process.env.DATABASE_URL!);
  const admin = new Bun.SQL(url.toString(),{max:1});
  await admin.unsafe(`CREATE DATABASE ${name} TEMPLATE template0 ENCODING 'UTF8'`);
  url.pathname = '/' + name;
  const db = new Bun.SQL(url.toString(),{max:1});
  try {
    const files = (await readdir('drizzle')).filter(file => file.endsWith('.sql')).sort();
    const target = files.findIndex(file => file === '0120_home_self_management.sql');
    const apply = async (file:string) => {
      for (const statement of (await Bun.file('drizzle/' + file).text()).split('--> statement-breakpoint'))
        if (statement.trim()) await db.unsafe(statement);
    };
    for (const file of files.slice(0,target)) await apply(file);

    const account = async (username:string,profile:Record<string,string>={},hash:string|null='fixture') => {
      const [row] = await db`INSERT INTO users(username,password_hash,settings) VALUES(${username},${hash},${{profile}}::jsonb) RETURNING id`;
      return row.id as string;
    };
    const link = async (owner:string,member:string|null,day:number,values:{name:string;artwork?:string;pin?:string}) => {
      const [row] = await db`INSERT INTO home_profiles(owner_id,member_id,owner_profile,name,artwork,pin_hash,created_at)
        VALUES(${owner},${member},${member === null},${values.name},${values.artwork ?? null},${values.pin ?? null},${`2026-01-0${day}T00:00:00Z`}::timestamptz) RETURNING id`;
      return row.id as string;
    };
    const [first,second,shared,pictured,household] = [await account('first'),await account('second'),await account('shared'),
      await account('pictured',{avatar:'account.png',displayName:'Chosen name'}),await account('household')];
    const child = await account('home-child',{displayName:'Old child'},null);
    // Insert the later link first, so row order cannot be what decides.
    const later = await link(second,shared,3,{name:'Later',artwork:'later.png',pin:'later-pin'});
    const earlier = await link(first,shared,2,{name:'Earlier',artwork:'earlier.png',pin:'earlier-pin'});
    await link(first,pictured,2,{name:'Home name',artwork:'home.png'});
    await link(household,null,4,{name:'Head',artwork:'head.png',pin:'head-pin'});
    await link(household,child,4,{name:'Child',artwork:'child.png',pin:'child-pin'});
    await link(first,household,1,{name:'Guest',artwork:'guest.png',pin:'guest-pin'});
    await db`INSERT INTO sessions(user_id,token_hash,expires_at,home_profile_id) VALUES(${second},'device',now()+interval '1 day',${later})`;

    await db.begin(async tx => {
      for (const statement of (await Bun.file('drizzle/' + files[target]).text()).split('--> statement-breakpoint'))
        if (statement.trim()) await tx.unsafe(statement);
    });

    expect(await db`SELECT owner_id,member_id FROM home_profiles ORDER BY created_at,member_id=${pictured}`).toEqual([
      {owner_id:first,member_id:shared},{owner_id:first,member_id:pictured},{owner_id:household,member_id:child},
    ]);
    const profiles = await db`SELECT u.username,u.settings#>>'{profile,avatar}' AS avatar,u.settings#>>'{profile,displayName}' AS name,u.settings->>'homeNickname' AS nickname,p.pin_hash AS pin
      FROM users u LEFT JOIN profile_pins p ON p.user_id=u.id WHERE u.id IN (${shared},${pictured},${household},${child}) ORDER BY u.username`;
    expect(profiles).toEqual([
      {username:'home-child',avatar:'child.png',name:'Child',nickname:null,pin:'child-pin'},
      {username:'household',avatar:'head.png',name:null,nickname:'Head',pin:'head-pin'},
      {username:'pictured',avatar:'account.png',name:'Chosen name',nickname:'Home name',pin:null},
      {username:'shared',avatar:'earlier.png',name:null,nickname:'Earlier',pin:'earlier-pin'},
    ]);
    expect(await db`SELECT profile_id,artwork,unlinked FROM home_profile_legacy WHERE member_id=${shared} ORDER BY linked_at`).toEqual([
      {profile_id:earlier,artwork:'earlier.png',unlinked:false},{profile_id:later,artwork:'later.png',unlinked:true},
    ]);
    expect(await db`SELECT count(*)::int AS kept FROM home_profile_legacy`).toEqual([{kept:6}]);
    expect(await db`SELECT home_picker,home_profile_id FROM sessions`).toEqual([{home_picker:true,home_profile_id:null}]);
    await expect((async () => { await db`INSERT INTO home_profiles(owner_id,member_id) VALUES(${second},${shared})`; })()).rejects.toThrow();
  } finally {
    await db.close();
    await admin.unsafe(`DROP DATABASE ${name} WITH (FORCE)`);
    await admin.close();
  }
});
