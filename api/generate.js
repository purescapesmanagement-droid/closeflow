module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'Missing GEMINI_API_KEY' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const industry = String(body.industry || 'general').slice(0, 80);
  const language = String(body.language || 'cn').slice(0, 20);
  const offer = String(body.offer || '').slice(0, 200);
  const usp = String(body.usp || '').slice(0, 400);

  const langGuide = {
    cn: 'Malaysian Chinese (大马自然口语, avoid stiff Mainland China phrasing, use local context like 雪隆区/PM/透明报价)',
    en: 'Malaysian English (conversational, direct, local RM pricing context)',
    bm: 'Bahasa Melayu (natural conversational Malaysian Malay, friendly and trustworthy)',
    mix: 'Malaysian Trilingual Mix (CN + EN + BM concise sections suitable for KL/Selangor ads)'
  }[language] || 'Malaysian Chinese';

  const prompt = `You are a senior Malaysian conversion copywriter.
Industry: ${industry}
Target Language Style: ${langGuide}
Offer: ${offer}
Core USP / Pain Points: ${usp}

Return ONLY valid JSON with these exact 5 string keys (no markdown fences):
{
  "fbAd": "High-converting Meta (FB/IG) ad copy with hook, bullet points, and WhatsApp CTA",
  "videoScript": "15-second TikTok/Reels/Xiaohongshu spoken script split into [0-3s Hook], [3-10s Pain/Value], [10-15s CTA]",
  "waDay0": "Friendly Day-0 WhatsApp icebreaker within 30 seconds of enquiry",
  "waObjection": "Low-pressure WhatsApp response when prospect says 'too expensive' or 'let me think about it'",
  "waDay3": "Non-pushy Day-3 WhatsApp follow-up to revive blue-ticked leads"
}`;

  try {
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const aiRes = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.7, responseMimeType: 'application/json' }
      })
    });
    if (!aiRes.ok) return res.status(502).json({ error: 'Upstream AI error' });
    const aiJson = await aiRes.json();
    const rawText = aiJson?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    return res.status(200).json(JSON.parse(rawText));
  } catch (e) {
    return res.status(502).json({ error: 'AI generation failed' });
  }
};
