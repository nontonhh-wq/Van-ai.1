const SB = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SECRET_KEY;
const PUB = "sb_publishable_vqO0qvoOnHF8DjenEF57Kw_f0Qil1hc";
const H = { apikey: KEY, "Content-Type": "application/json" };
const FREE_LIMIT = 20;
const PREMIUM_LIMIT = 200;

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(200).send("VAN AI backend aktif ✅");
  }
  try {
    const token = (req.headers.authorization || "").replace("Bearer ", "");
    if (!token) return res.status(401).json({ reply: "Silakan masuk dulu." });

    const ur = await fetch(SB + "/auth/v1/user", {
      headers: { apikey: PUB, Authorization: "Bearer " + token }
    });
    if (!ur.ok) return res.status(401).json({ reply: "Sesi habis, silakan masuk lagi." });
    const user = await ur.json();

    const message = ((req.body && req.body.message) || "").toString().trim();
    if (!message) return res.status(400).json({ reply: "Pesan kosong." });
    if (message.length > 2000) return res.status(400).json({ reply: "Pesan terlalu panjang (maks 2000 huruf)." });

    // Cek paket
    const pr = await fetch(`${SB}/rest/v1/profiles?id=eq.${user.id}&select=premium_until,is_admin`, { headers: H });
    const prof = await pr.json();
    const p = (Array.isArray(prof) && prof[0]) || {};
    const premium = !!(p.is_admin || (p.premium_until && new Date(p.premium_until) > new Date()));
    const limit = premium ? PREMIUM_LIMIT : FREE_LIMIT;

    // Hitung pesan hari ini (reset tengah malam WIB)
    const d = new Date(Date.now() + 7 * 3600 * 1000);
    d.setUTCHours(0, 0, 0, 0);
    const start = new Date(d.getTime() - 7 * 3600 * 1000).toISOString();
    const cr = await fetch(
      `${SB}/rest/v1/messages?user_id=eq.${user.id}&role=eq.user&created_at=gte.${start}&select=id`,
      { headers: { ...H, Prefer: "count=exact", Range: "0-0" } }
    );
    const total = parseInt((cr.headers.get("content-range") || "*/0").split("/")[1]) || 0;
    if (total >= limit) {
      const tip = premium ? "" : " Upgrade ke Premium untuk 200 pesan/hari.";
      return res.status(429).json({ reply: `Batas harian ${limit} pesan sudah habis.${tip}`, sisa: 0 });
    }

    // Panggil AI
    const r = await fetch(process.env.BANGUNWEB_BASE_URL + "/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + process.env.BANGUNWEB_API_KEY
      },
      body: JSON.stringify({
        model: process.env.BANGUNWEB_MODEL,
        messages: [
          { role: "system", content: "Kamu adalah VAN AI, asisten yang ramah. Jawab dalam bahasa pengguna." },
          { role: "user", content: message }
        ]
      })
    });
    const data = await r.json();
    const reply = data.choices && data.choices[0] && data.choices[0].message.content;
    if (!reply) return res.status(502).json({ reply: "AI sedang bermasalah, coba lagi nanti." });

    await fetch(SB + "/rest/v1/messages", {
      method: "POST",
      headers: { ...H, Prefer: "return=minimal" },
      body: JSON.stringify([
        { user_id: user.id, role: "user", content: message },
        { user_id: user.id, role: "assistant", content: reply }
      ])
    });

    res.status(200).json({ reply, sisa: limit - total - 1 });
  } catch (e) {
    res.status(500).json({ reply: "Server error: " + e.message });
  }
};
