import {GEAR_PRODUCTION_PUBLIC_ORIGIN,gearPublicOrigin} from './gear-origins.mjs';
import {gearMailPolicyConfigured,stagingRecipients} from './gear-mail-policy.mjs';

const liveReplacement=`NOT EXISTS(SELECT 1 FROM gear_listings newer
  WHERE newer.seller_id=l.seller_id AND newer.duplicate_key=l.duplicate_key AND newer.id!=l.id
  AND newer.status IN ('available','pending') AND newer.expires_at>?)`;

const DAY=86400000;

export async function sendRenewalReminders(env,{now=Date.now(),fetcher=fetch}={}){
  const origin=gearPublicOrigin(env);
  if(!env.GEAR_PUBLIC_ORIGIN||!origin||!gearMailPolicyConfigured(env)||!env.GEAR_DB?.prepare||!env.GEAR_RESEND_API_KEY)throw new Error('Gear reminder configuration unavailable.');
  const cutoff=Number(env.GEAR_REMINDER_BACKFILL_THROUGH_MS)||0;
  const db=env.GEAR_DB;
  const recipients=origin===GEAR_PRODUCTION_PUBLIC_ORIGIN?null:JSON.stringify(stagingRecipients(env));
  const {results}=await db.prepare(`SELECT l.id,l.title,l.expires_at,s.email
    FROM gear_listings l JOIN gear_sellers s ON s.id=l.seller_id
    WHERE s.verified_at IS NOT NULL AND l.verified_at IS NOT NULL
    AND l.status IN ('available','pending','expired')
    AND ((l.expires_at>? AND l.status!='expired') OR l.expires_at<=?)
    AND l.expires_at<=? AND l.reminder_sent_for IS NOT l.expires_at
    AND (l.reminder_attempt_at IS NULL OR l.reminder_attempt_at<=?)
    AND l.reminder_suppressed_for IS NOT l.expires_at AND ${liveReplacement}
    AND NOT EXISTS(SELECT 1 FROM gear_deletions d WHERE d.listing_id=l.id)
    AND (? IS NULL OR s.email IN (SELECT value FROM json_each(?)))
    ORDER BY (l.expires_at<=?),l.reminder_attempt_at NULLS FIRST,l.expires_at,l.id LIMIT 30`).bind(now,cutoff,now+3*DAY,now-3600000,now,recipients,recipients,now).all();
  let sent=0,failed=0;
  for(const row of results){
    const claim=await db.prepare(`UPDATE gear_listings AS l SET reminder_attempt_at=?
      WHERE id=? AND expires_at=? AND reminder_sent_for IS NOT expires_at
      AND (reminder_attempt_at IS NULL OR reminder_attempt_at<=?)
      AND status IN ('available','pending','expired') AND verified_at IS NOT NULL
      AND reminder_suppressed_for IS NOT expires_at AND ${liveReplacement}
      AND EXISTS(SELECT 1 FROM gear_sellers WHERE id=l.seller_id AND verified_at IS NOT NULL AND email=?)
      RETURNING id`).bind(now,row.id,row.expires_at,now-3600000,now,row.email).first();
    if(!claim)continue;
    const expired=row.expires_at<=now;
    const date=new Date(row.expires_at).toLocaleDateString('en-US',{timeZone:'America/Los_Angeles',month:'long',day:'numeric'});
    const verb=expired?'expired':'expires';
    const action=expired?'Relist for 30 days':'Renew for 30 days';
    const link=origin+'/gear/?renew='+encodeURIComponent(row.id);
    try{
      const body=JSON.stringify({from:'Post & In Gear <gear@postandin.com>',to:[row.email],
          subject:'Your Gear Exchange listing '+verb+' '+date,
          text:'Your listing “'+row.title+'” '+verb+' on '+date+'.\n\nOpen My listings and choose “'+action+'”:\n'+link+
            '\n\nIf prompted, request a management link using this email address.'});
      const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body)));
      const payloadKey=Array.from(digest,byte=>byte.toString(16).padStart(2,'0')).join('');
      const response=await fetcher('https://api.resend.com/emails',{method:'POST',redirect:'manual',
        signal:AbortSignal.timeout(10000),headers:{Authorization:'Bearer '+env.GEAR_RESEND_API_KEY,
          'Content-Type':'application/json','Idempotency-Key':'gear-reminder-'+row.id+'-'+row.expires_at+'-'+payloadKey},
        body});
      if(!response.ok)throw new Error('Gear renewal email delivery failed.');
    }catch{
      failed++;
      continue;
    }
    await db.prepare('UPDATE gear_listings SET reminder_sent_for=? WHERE id=? AND expires_at=?')
      .bind(row.expires_at,row.id,row.expires_at).run();
    sent++;
  }
  if(failed)throw new Error(`Gear renewal email delivery failed for ${failed} listing(s).`);
  return sent;
}
