// ============================================================
// NextRoof Email Router — Cloudflare Worker
//
// Outbound transactional email routing using Cloudflare Email
// Service (`send_email` binding). Replaces the legacy MailChannels
// free API, which was terminated on 2024-06-30.
//
// HTTP contract (POST only):
//   Header: X-Auth-Token: <NEXTROOF_AUTH_TOKEN>
//   Body:   { from?: {email,name}, to: [{email,name}], subject,
//             html?, text?, tags?: [{name,value}] }
// ============================================================

export default {
  async fetch(request, env) {
    if (request.method !== 'POST') {
      return new Response('Method Not Allowed', { status: 405 });
    }

    const authToken = request.headers.get('X-Auth-Token');
    if (!authToken || authToken !== env.NEXTROOF_AUTH_TOKEN) {
      return new Response('Unauthorized', { status: 401 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return new Response('Invalid JSON', { status: 400 });
    }

    const { from, to, subject, html, text, replyTo, tags } = body;

    if (!to?.length || !subject || (!html && !text)) {
      return new Response('Missing required fields: to, subject, html or text', { status: 400 });
    }

    const templateTag = Array.isArray(tags)
      ? tags.find(t => t && t.name === 'template')?.value
      : undefined;

    try {
      const result = await env.EMAIL.send({
        to: to.map(r => ({ email: r.email, name: r.name ?? r.email.split('@')[0] })),
        from: {
          email: from?.email ?? env.FROM_EMAIL ?? 'hello@nextroof.co.uk',
          name: from?.name ?? env.FROM_NAME ?? 'NextRoof',
        },
        subject,
        ...(html ? { html } : {}),
        ...(text ? { text } : {}),
        ...(replyTo ? { replyTo: { email: replyTo.email ?? replyTo } } : {}),
        ...(templateTag ? { headers: { 'X-NextRoof-Template': templateTag } } : {}),
      });

      return new Response(JSON.stringify({ success: true, id: result.messageId }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      const message = err?.code ? `${err.code}: ${err.message}` : String(err?.message ?? err);
      console.error('Email Service error:', message);
      return new Response(JSON.stringify({ success: false, error: message }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  },
};
