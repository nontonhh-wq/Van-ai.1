const SB = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SECRET_KEY;
const PUB = "sb_publishable_vqO0qvoOnHF8DjenEF57Kw_f0Qil1hc";
const H = { apikey: KEY, "Content-Type": "application/json" };

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ message: "Metode salah." });
  try {
    const token = (req.headers.authorization || "").replace("Bearer ", "");
    const ur = await fetch(SB + "/auth/v1/user", {
      headers: { apikey: PUB, Authorization: "Bearer " + token }
    });
    if (!ur.ok) return res.status(401).json({ message: "Silakan masuk lagi." });
    const user = await ur.json();

    const ar = await fetch(`${SB}/rest/v1/profiles?id=eq.${user.id}&select=is_admin`, { headers: H });
    const a = await ar.json();
    if (!(Array.isArray(a) && a[0] && a[0].is_admin)) {
      return res.status(403).json({ message: "Khusus admin." });
    }

    const body = req.body || {};

    if (body.action === "list") {
      const lr = await fetch(
        `${SB}/rest/v1/profiles?select=email,premium_until,is_admin&order=created_at.desc&limit=30`,
        { headers: H }
      );
      return res.status(200).json({ users: await lr.json() });
    }

    const email = (body.email || "").toString().trim().toLowerCase();
    if (!email) return res.status(400).json({ message: "Isi email dulu." });

    const fr = await fetch(
      `${SB}/rest/v1/profiles?email=eq.${encodeURIComponent(email)}&select=id,premium_until`,
      { headers: H }
    );
    const found = await fr.json();
    if (!Array.isArray(found) || !found[0]) {
      return res.status(404).json({ message: "Email belum terdaftar." });
    }
    const target = found[0];

    let newValue = null;
    let msg = "Premium dicabut: " + email;
    if (body.action === "grant") {
      const days = Math.min(Math.max(parseInt(body.days) || 30, 1), 365);
      const now = Date.now();
      const cur = target.premium_until ? new Date(target.premium_until).getTime() : 0;
      const base = Math.max(now, cur);
      newValue = new Date(base + days * 86400000).toISOString();
      msg = `Premium aktif untuk ${email} sampai ` +
        new Date(newValue).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
    } else if (body.action !== "revoke") {
      return res.status(400).json({ message: "Aksi tidak dikenal." });
    }

    await fetch(`${SB}/rest/v1/profiles?id=eq.${target.id}`, {
      method: "PATCH",
      headers: { ...H, Prefer: "return=minimal" },
      body: JSON.stringify({ premium_until: newValue })
    });
    res.status(200).json({ message: msg });
  } catch (e) {
    res.status(500).json({ message: "Server error: " + e.message });
  }
};
