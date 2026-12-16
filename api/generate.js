module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return res.status(500).json({ error: 'Missing GEMINI_API_KEY' });

  let body = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  } catch (e) {
    body = {};
  }

  const industry = String(body.industry || 'general').slice(0, 80);
  const language = String(body.language || 'en').slice(0, 20);
  const offer = String(body.offer || '').slice(0, 200);
  const usp = String(body.usp || '').slice(0, 400);

  const langMap = {
    cn: 'Malaysian Chinese (natural local KL/Selangor conversational tone, avoid stiff Mainland China phrasing)',
    en: 'Malaysian English (conversational, direct, local RM pricing context)',
    bm: 'Bahasa Melayu (natural conversational Malaysian Malay, friendly and trustworthy)',
    mix: 'Malaysian Trilingual Mix (concise EN + BM + Chinese sections suitable for Malaysian ads)'
  };
  const langGuide = langMap[language] || langMap.en;

  const prompt = [
    'You are a senior Malaysian conversion copywriter.',
    'Industry: ' + industry,
    'Target Language Style: ' + langGuide,
    'Offer: ' + offer,
    'Core USP / Pain Points: ' + usp,
    'Return ONLY valid JSON with these exact 5 string keys (no markdown fences):',
    '{"fbAd":"High-converting Meta (FB/IG) ad copy with hook, bullet points, and WhatsApp CTA","videoScript":"15-second TikTok/Reels/Xiaohongshu spoken script split into [0-3s Hook], [3-10s Value], [10-15s CTA]","waDay0":"Friendly Day-0 WhatsApp icebreaker within 30 seconds of enquiry","waObjection":"Low-pressure WhatsApp response when prospect says too expensive or let me think","waDay3":"Non-pushy Day-3 WhatsApp follow-up to revive blue-ticked leads"}'
  ].join('\n');

  const models = ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite'];
  let lastError = 'AI generation failed';

  for (let i = 0; i < models.length; i++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const apiUrl = 'https://generativelanguage.googleapis.com/v1beta/models/' + models[i] + ':generateContent?key=' + encodeURIComponent(apiKey);
      const aiRes = await fetch(apiUrl, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.7, responseMimeType: 'application/json' }
        })
      });
      clearTimeout(timer);

      if (!aiRes.ok) {
        const errData = await aiRes.json().catch(() => ({}));
        lastError = (errData && errData.error && errData.error.message) ? errData.error.message : ('HTTP ' + aiRes.status);
        continue;
      }

      const aiJson = await aiRes.json();
      let rawText = (aiJson && aiJson.candidates && aiJson.candidates[0] && aiJson.candidates[0].content && aiJson.candidates[0].content.parts && aiJson.candidates[0].content.parts[0] && aiJson.candidates[0].content.parts[0].text) || '{}';
      rawText = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      return res.status(200).json(JSON.parse(rawText));
    } catch (e) {
      clearTimeout(timer);
      lastError = e.name === 'AbortError' ? 'Timeout' : (e.message || lastError);
    }
  }

  return res.status(502).json({ error: lastError });
};
