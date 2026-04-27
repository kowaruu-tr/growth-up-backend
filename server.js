// ═══════════════════════════════════════════════════
// GROWTH UP — Backend API Server
// ═══════════════════════════════════════════════════
const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const { v4: uuid } = require("uuid");

const app = express();
const PORT = process.env.PORT || 3001;
const DB_PATH = path.join(__dirname, "db.json");

// ═══════════════════════════════════════════════════
// DEV ACCOUNT — Senin özel hesabın
// ═══════════════════════════════════════════════════
const DEV_EMAIL = "kowaru@growthup.dev"; // Bu emaille kayıt ol

app.use(cors());
app.use(express.json());

// ═══════════════════════════════════════════════════
// DATABASE HELPERS
// ═══════════════════════════════════════════════════
function readDB() {
  const raw = fs.readFileSync(DB_PATH, "utf-8");
  return JSON.parse(raw);
}

function writeDB(data) {
  const clean = { ...data };
  delete clean._schema;
  const db = readDB();
  const merged = { ...db, ...clean };
  fs.writeFileSync(DB_PATH, JSON.stringify(merged, null, 2), "utf-8");
}

// ═══════════════════════════════════════════════════
// BOSS DATA
// ═══════════════════════════════════════════════════
const BOSSES = [
  { id: "narubo", name: "Narubo", desc: "Koşan ninja, nereye koştuğunu bilmiyor.", hp: 800, xp: 30, title: "Ninja Avcısı", weak: "legs", tier: 1, color: "#F97316" },
  { id: "copycat", name: "Copycat Ninja", desc: "Her hareketini kopyalar, hiçbirinde usta değil.", hp: 1200, xp: 45, title: "Orijinal", weak: "forearms", tier: 1, color: "#94A3B8" },
  { id: "broken", name: "The Broken Ninja", desc: "Bir zamanlar kahraman, şimdi gölgelerde.", hp: 2500, xp: 80, title: "Gölge Kırıcı", weak: "chest", tier: 2, color: "#EF4444" },
  { id: "hei", name: "Head of Hei Clan", desc: "Klan'ın demir yumruğu. Merhamet bilmez.", hp: 3500, xp: 100, title: "Klan Yıkıcı", weak: "shoulders", tier: 2, color: "#7C3AED" },
  { id: "thunder", name: "Thunder God", desc: "Gök gürültüsüyle gelir, şimşekle vurur.", hp: 4500, xp: 120, title: "Fırtına Yürüyeni", weak: "biceps", tier: 2, color: "#3B82F6" },
  { id: "titan", name: "Muscle Titan", desc: "Duvarları yıkan dev. Her adımı deprem.", hp: 7000, xp: 180, title: "Titan Katili", weak: "legs", tier: 3, color: "#DC2626" },
  { id: "symbol", name: "Symbol of Power", desc: "Bir zamanlar en güçlüydü. Gücü hâlâ efsane.", hp: 9000, xp: 220, title: "Yeni Sembol", weak: "back", tier: 3, color: "#EAB308" },
  { id: "fallen", name: "The Fallen One", desc: "Karanlığa düşmüş melek. Acısı onu güçlendirdi.", hp: 11000, xp: 280, title: "Işık Taşıyıcı", weak: "abs", tier: 3, color: "#1E293B" },
  { id: "deo", name: "Deo", desc: "Zamanın ötesinde var olan. Seni durdurmaya geldi.", hp: 14000, xp: 350, title: "Zaman Yürüyeni", weak: "chest", tier: 3, color: "#FBBF24", special: "Son 1 saatte hasar %50 azalır!" },
  { id: "queen", name: "Queen of Curses", desc: "Lanetlerin kraliçesi. Bin yıldır kimse yenemedi.", hp: 18000, xp: 400, title: "Lanet Kırıcı", weak: "triceps", tier: 4, color: "#DB2777" },
  { id: "honored", name: "The Honored One", desc: "Doğduğu gün dengeler değişti. Tek başına bir ordu.", hp: 25000, xp: 600, title: "Sonsuzluğun Ötesi", weak: null, tier: 4, color: "#7DD3FC" },
];

const CLASSES = { kas: "Berserker", yag: "Assassin", guc: "Tank" };

// ═══════════════════════════════════════════════════
// AUTH ENDPOINTS
// ═══════════════════════════════════════════════════

// Kayıt ol
app.post("/api/auth/register", async (req, res) => {
  try {
    const { email, password, name, age, weight, height, goal } = req.body;
    if (!email || !password || !name) {
      return res.status(400).json({ error: "Email, şifre ve isim gerekli" });
    }

    const db = readDB();
    const exists = db.users.find((u) => u.email === email);
    if (exists) {
      return res.status(400).json({ error: "Bu email zaten kayıtlı" });
    }

    const hashed = await bcrypt.hash(password, 10);
    const isDev = email === DEV_EMAIL;
    const user = {
      id: uuid(),
      email,
      password: hashed,
      name,
      age: Number(age) || 25,
      weight: Number(weight) || 70,
      height: Number(height) || 175,
      goal: goal || "kas",
      class: CLASSES[goal] || "Berserker",
      profXP: 0,
      muscleXP: { chest: 0, back: 0, shoulders: 0, biceps: 0, triceps: 0, legs: 0, abs: 0, forearms: 0 },
      streak: 0,
      lastWorkoutDate: null,
      prRecords: {},
      unlockedAchievements: [],
      activeTitle: "",
      isPremium: isDev,
      premiumExpiry: isDev ? "2099-12-31T00:00:00.000Z" : null,
      isDev,
      createdAt: new Date().toISOString(),
    };

    db.users.push(user);
    writeDB(db);

    const { password: _, ...safeUser } = user;
    res.json({ user: safeUser });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Giriş yap
app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const db = readDB();
    const user = db.users.find((u) => u.email === email);
    if (!user) return res.status(401).json({ error: "Kullanıcı bulunamadı" });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: "Yanlış şifre" });

    // Streak kontrolü
    if (user.lastWorkoutDate) {
      const last = new Date(user.lastWorkoutDate);
      const now = new Date();
      const diff = Math.floor((now - last) / 86400000);
      if (diff > 1) {
        user.streak = 0;
        writeDB(db);
      }
    }

    const { password: _, ...safeUser } = user;
    res.json({ user: safeUser });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════════════
// USER ENDPOINTS
// ═══════════════════════════════════════════════════

// Profil getir
app.get("/api/user/:id", (req, res) => {
  const db = readDB();
  const user = db.users.find((u) => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: "Kullanıcı bulunamadı" });
  const { password, ...safeUser } = user;
  res.json(safeUser);
});

// Profil güncelle
app.put("/api/user/:id", (req, res) => {
  const db = readDB();
  const idx = db.users.findIndex((u) => u.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Kullanıcı bulunamadı" });

  const allowed = ["name", "age", "weight", "height", "goal", "activeTitle"];
  allowed.forEach((key) => {
    if (req.body[key] !== undefined) db.users[idx][key] = req.body[key];
  });
  if (req.body.goal) db.users[idx].class = CLASSES[req.body.goal] || db.users[idx].class;

  writeDB(db);
  const { password, ...safeUser } = db.users[idx];
  res.json(safeUser);
});

// ═══════════════════════════════════════════════════
// WORKOUT ENDPOINTS
// ═══════════════════════════════════════════════════

// Antrenman tamamla
app.post("/api/workout/complete", (req, res) => {
  try {
    const { userId, muscles, cardio, exercises, cardioLogs } = req.body;
    const db = readDB();
    const userIdx = db.users.findIndex((u) => u.id === userId);
    if (userIdx === -1) return res.status(404).json({ error: "Kullanıcı bulunamadı" });

    const user = db.users[userIdx];
    const METS = { chest: 5, back: 5.5, shoulders: 4.5, biceps: 3.5, triceps: 3.5, legs: 6, abs: 4, forearms: 3 };
    const LVLS = [0, 500, 1500, 3500, 7000, 12000];
    const getLvl = (xp) => { let l = 1; for (let i = LVLS.length - 1; i >= 0; i--) { if (xp >= LVLS[i]) { l = i + 1; break; } } return l; };

    // XP hesapla
    const xpGains = {};
    let totalSets = 0;
    let maxWeight = 0;
    let totalDamage = 0;
    const newPRs = [];

    if (exercises) {
      exercises.forEach((ex) => {
        const sets = (ex.sets || []).map((s) => ({
          reps: parseInt(s.reps) || 10,
          weight: parseFloat(s.weight) || 20,
        }));
        totalSets += sets.length;
        sets.forEach((s) => {
          if (s.weight > maxWeight) maxWeight = s.weight;
          totalDamage += s.weight;
        });
        const xp = Math.round(sets.reduce((a, s) => a + s.reps * s.weight * 0.05 + s.reps, 0));
        xpGains[ex.muscleId] = (xpGains[ex.muscleId] || 0) + xp;

        // PR kontrolü
        const bestWeight = Math.max(...sets.map((s) => s.weight));
        const prevPR = user.prRecords[ex.name];
        if (prevPR !== undefined && bestWeight > prevPR) {
          newPRs.push({ exercise: ex.name, weight: bestWeight, prev: prevPR });
        }
        user.prRecords[ex.name] = Math.max(bestWeight, user.prRecords[ex.name] || 0);
      });
    }

    // Kardiyotime XP
    if (cardio && cardioLogs) {
      cardio.forEach((cid) => {
        const c = cardioLogs[cid];
        const dur = parseFloat(c?.duration) || 0;
        xpGains["cardio"] = (xpGains["cardio"] || 0) + Math.round(dur * 1.5);
      });
    }

    // Kalori hesapla
    const totalMins = totalSets * 2.5 + (exercises?.length || 0) * 1.5;
    let cal = 0;
    if (muscles?.length) {
      let avgMET = 0;
      muscles.forEach((id) => (avgMET += METS[id] || 4));
      cal += (avgMET / muscles.length * user.weight * totalMins) / 60;
    }
    if (cardioLogs) {
      Object.values(cardioLogs).forEach((c) => {
        const dur = parseFloat(c.duration) || 0;
        const spd = parseFloat(c.speed) || 6;
        let met = spd > 10 ? 11 : spd > 8 ? 9 : spd > 6 ? 7 : 6;
        cal += (met * user.weight * dur) / 60;
      });
    }
    cal = Math.round(cal);

    // Kas XP güncelle + level up kontrolü
    let profGain = 0;
    const levelUps = [];
    Object.entries(xpGains).forEach(([mid, xp]) => {
      if (mid === "cardio") return;
      const oldLvl = getLvl(user.muscleXP[mid] || 0);
      user.muscleXP[mid] = (user.muscleXP[mid] || 0) + xp;
      const newLvl = getLvl(user.muscleXP[mid]);
      if (newLvl > oldLvl) {
        const bonus = [0, 50, 100, 200, 350, 500][newLvl - 1] || 500;
        profGain += bonus;
        levelUps.push({ muscle: mid, level: newLvl });
      }
    });

    // Boss hasar
    let bossResult = null;
    const activeEvent = db.boss_events.find((e) => !e.isDefeated && new Date(e.endsAt) > new Date());
    if (activeEvent && totalDamage > 0) {
      let dmg = totalDamage;
      if (activeEvent.weak && muscles?.includes(activeEvent.weak)) {
        dmg = Math.round(totalDamage * 1.5);
      }
      // Deo özel mekaniği
      if (activeEvent.bossId === "deo") {
        const remaining = new Date(activeEvent.endsAt) - new Date();
        if (remaining < 3600000) dmg = Math.round(dmg * 0.5);
      }

      activeEvent.currentHP = Math.max(0, activeEvent.currentHP - dmg);
      activeEvent.participants += 1;

      db.boss_damage_logs.push({
        id: uuid(),
        eventId: activeEvent.id,
        userId: user.id,
        userName: user.name,
        damage: dmg,
        date: new Date().toISOString(),
      });

      bossResult = { name: activeEvent.name, color: activeEvent.color, damage: dmg, killed: false };

      if (activeEvent.currentHP <= 0) {
        activeEvent.isDefeated = true;
        activeEvent.defeatedAt = new Date().toISOString();
        profGain += activeEvent.xpReward;
        bossResult.killed = true;
        bossResult.title = activeEvent.titleReward;
      }
    }

    // Streak güncelle
    const today = new Date().toISOString().split("T")[0];
    const lastDate = user.lastWorkoutDate ? user.lastWorkoutDate.split("T")[0] : null;
    if (lastDate === today) {
      // Aynı gün, streak değişmez
    } else if (lastDate) {
      const diff = Math.floor((new Date(today) - new Date(lastDate)) / 86400000);
      if (diff === 1) user.streak += 1;
      else if (diff > 1) user.streak = 1;
    } else {
      user.streak = 1;
    }
    user.lastWorkoutDate = new Date().toISOString();

    // Toplam XP
    const totalXP = Object.values(xpGains).reduce((a, b) => a + b, 0);
    user.profXP += totalXP + profGain;

    // Antrenman kaydet
    const workout = {
      id: uuid(),
      userId: user.id,
      muscles: muscles || [],
      cardio: cardio || [],
      exercises: exercises || [],
      cardioLogs: cardioLogs || {},
      earnedXP: xpGains,
      totalCalories: cal,
      totalDamage,
      bossId: activeEvent?.bossId || null,
      bossDamage: bossResult?.damage || 0,
      date: new Date().toISOString(),
    };
    db.workouts.push(workout);

    // Achievement kontrolü
    const workoutCount = db.workouts.filter((w) => w.userId === user.id).length;
    const newAchievements = [];
    const achChecks = [
      { id: "awaken", check: () => workoutCount >= 1 },
      { id: "centurion", check: () => maxWeight >= 100 },
      { id: "balance", check: () => Object.values(user.muscleXP).every((x) => x >= 500) },
      { id: "iron", check: () => user.streak >= 7 },
      { id: "punch", check: () => totalXP >= 500 },
      { id: "shadow", check: () => new Date().getHours() >= 22 },
      { id: "dawn", check: () => new Date().getHours() < 7 },
      { id: "armor", check: () => { const ls = Object.values(user.muscleXP).map(getLvl); return ls.every((l) => l >= 2) && new Set(ls).size === 1; } },
      { id: "titan_slayer", check: () => db.boss_events.some((e) => e.isDefeated) },
      { id: "streak30", check: () => user.streak >= 30 },
    ];
    const achData = {
      awaken: { name: "İlk Uyanış", icon: "⚡", xp: 20 },
      centurion: { name: "Centurion", icon: "🏛️", xp: 50 },
      balance: { name: "Dengeci", icon: "⚖️", xp: 80 },
      iron: { name: "Demir İrade", icon: "🔥", xp: 100 },
      punch: { name: "One Punch", icon: "👊", xp: 60 },
      shadow: { name: "Gölge Savaşçı", icon: "🌙", xp: 30 },
      dawn: { name: "Şafak Nöbetçisi", icon: "🌅", xp: 30 },
      armor: { name: "Tam Zırh", icon: "🛡️", xp: 120 },
      titan_slayer: { name: "Titan Katili", icon: "⚔️", xp: 150 },
      streak30: { name: "Alev Ruhu", icon: "💀", xp: 200 },
    };
    achChecks.forEach(({ id, check }) => {
      if (!user.unlockedAchievements.includes(id) && check()) {
        user.unlockedAchievements.push(id);
        user.profXP += achData[id].xp;
        newAchievements.push({ id, ...achData[id] });
        db.achievements_log.push({
          id: uuid(),
          odaId: id,
          userId: user.id,
          date: new Date().toISOString(),
        });
      }
    });

    writeDB(db);

    const { password, ...safeUser } = user;
    res.json({
      user: safeUser,
      workout,
      earnedXP: xpGains,
      totalXP,
      totalCalories: cal,
      totalDamage,
      newPRs,
      levelUps,
      bossResult,
      newAchievements,
      streak: user.streak,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Antrenman geçmişi
app.get("/api/workout/history/:userId", (req, res) => {
  const db = readDB();
  const workouts = db.workouts
    .filter((w) => w.userId === req.params.userId)
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 20);
  res.json(workouts);
});

// ═══════════════════════════════════════════════════
// LEADERBOARD ENDPOINTS
// ═══════════════════════════════════════════════════

// Global leaderboard
app.get("/api/leaderboard/global", (req, res) => {
  const db = readDB();
  const board = db.users
    .map((u) => ({
      id: u.id,
      name: u.name,
      xp: u.profXP,
      class: u.class,
      goal: u.goal,
      activeTitle: u.activeTitle,
      streak: u.streak,
    }))
    .sort((a, b) => b.xp - a.xp)
    .slice(0, 50);
  res.json(board);
});

// Sınıf bazlı leaderboard
app.get("/api/leaderboard/class/:className", (req, res) => {
  const db = readDB();
  const goalMap = { Berserker: "kas", Assassin: "yag", Tank: "guc" };
  const goal = goalMap[req.params.className] || req.params.className;
  const board = db.users
    .filter((u) => u.goal === goal)
    .map((u) => ({
      id: u.id,
      name: u.name,
      xp: u.profXP,
      class: u.class,
      activeTitle: u.activeTitle,
      streak: u.streak,
    }))
    .sort((a, b) => b.xp - a.xp)
    .slice(0, 50);
  res.json(board);
});

// Boss leaderboard (aktif etkinlik)
app.get("/api/leaderboard/boss", (req, res) => {
  const db = readDB();
  const activeEvent = db.boss_events.find((e) => !e.isDefeated && new Date(e.endsAt) > new Date());
  if (!activeEvent) return res.json({ event: null, board: [] });

  const logs = db.boss_damage_logs.filter((l) => l.eventId === activeEvent.id);
  const userDmg = {};
  logs.forEach((l) => {
    if (!userDmg[l.userId]) userDmg[l.userId] = { name: l.userName, damage: 0 };
    userDmg[l.userId].damage += l.damage;
  });

  const board = Object.values(userDmg)
    .sort((a, b) => b.damage - a.damage)
    .slice(0, 50);

  res.json({ event: activeEvent, board });
});

// ═══════════════════════════════════════════════════
// BOSS EVENT ENDPOINTS
// ═══════════════════════════════════════════════════

// Aktif boss getir
app.get("/api/boss/active", (req, res) => {
  const db = readDB();
  const active = db.boss_events.find((e) => !e.isDefeated && new Date(e.endsAt) > new Date());
  res.json(active || null);
});

// Boss listesi (yenilen/yenilmeyen)
app.get("/api/boss/list", (req, res) => {
  const db = readDB();
  const defeated = db.boss_events.filter((e) => e.isDefeated).map((e) => e.bossId);
  const list = BOSSES.map((b) => ({
    ...b,
    defeated: defeated.includes(b.id),
  }));
  res.json(list);
});

// Boss spawn (admin veya cron job)
app.post("/api/boss/spawn", (req, res) => {
  const db = readDB();

  // Aktif boss varsa spawn etme
  const active = db.boss_events.find((e) => !e.isDefeated && new Date(e.endsAt) > new Date());
  if (active) return res.json({ message: "Zaten aktif bir boss var", event: active });

  // Rastgele boss seç (tier 1-2 ağırlıklı)
  const { bossId } = req.body;
  let boss;
  if (bossId) {
    boss = BOSSES.find((b) => b.id === bossId);
  } else {
    const weights = BOSSES.map((b) => (b.tier <= 2 ? 3 : b.tier === 3 ? 2 : 1));
    const total = weights.reduce((a, b) => a + b, 0);
    let rand = Math.random() * total;
    for (let i = 0; i < BOSSES.length; i++) {
      rand -= weights[i];
      if (rand <= 0) { boss = BOSSES[i]; break; }
    }
  }

  if (!boss) return res.status(400).json({ error: "Boss bulunamadı" });

  // Daha önce yenildiyse HP %10 artır
  const prevDefeats = db.boss_events.filter((e) => e.bossId === boss.id && e.isDefeated).length;
  const hpMultiplier = 1 + prevDefeats * 0.1;

  const event = {
    id: uuid(),
    bossId: boss.id,
    name: boss.name,
    desc: boss.desc,
    maxHP: Math.round(boss.hp * hpMultiplier),
    currentHP: Math.round(boss.hp * hpMultiplier),
    tier: boss.tier,
    weak: boss.weak,
    color: boss.color,
    special: boss.special || null,
    xpReward: boss.xp,
    titleReward: boss.title,
    startsAt: new Date().toISOString(),
    endsAt: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
    participants: 0,
    isDefeated: false,
    defeatedAt: null,
  };

  db.boss_events.push(event);
  writeDB(db);
  res.json(event);
});

// ═══════════════════════════════════════════════════
// FOOD LOG ENDPOINTS
// ═══════════════════════════════════════════════════

// Yiyecek ekle
app.post("/api/food/log", (req, res) => {
  const { userId, item } = req.body;
  const db = readDB();
  const today = new Date().toISOString().split("T")[0];

  let dayLog = db.food_logs.find((l) => l.userId === userId && l.date === today);
  if (!dayLog) {
    dayLog = { id: uuid(), userId, date: today, items: [] };
    db.food_logs.push(dayLog);
  }

  dayLog.items.push({
    id: uuid(),
    name: item.name,
    calories: item.calories,
    protein: item.protein,
    qty: item.qty || 1,
  });

  writeDB(db);
  res.json(dayLog);
});

// Günlük yiyecek listesi
app.get("/api/food/log/:userId", (req, res) => {
  const db = readDB();
  const today = new Date().toISOString().split("T")[0];
  const dayLog = db.food_logs.find((l) => l.userId === req.params.userId && l.date === today);
  res.json(dayLog || { items: [] });
});

// Yiyecek güncelle (qty değiştir)
app.put("/api/food/log/:userId/:itemId", (req, res) => {
  const db = readDB();
  const today = new Date().toISOString().split("T")[0];
  const dayLog = db.food_logs.find((l) => l.userId === req.params.userId && l.date === today);
  if (!dayLog) return res.status(404).json({ error: "Log bulunamadı" });

  const item = dayLog.items.find((i) => i.id === req.params.itemId);
  if (!item) return res.status(404).json({ error: "Yiyecek bulunamadı" });

  if (req.body.qty !== undefined) item.qty = req.body.qty;
  writeDB(db);
  res.json(dayLog);
});

// Yiyecek sil
app.delete("/api/food/log/:userId/:itemId", (req, res) => {
  const db = readDB();
  const today = new Date().toISOString().split("T")[0];
  const dayLog = db.food_logs.find((l) => l.userId === req.params.userId && l.date === today);
  if (!dayLog) return res.status(404).json({ error: "Log bulunamadı" });

  dayLog.items = dayLog.items.filter((i) => i.id !== req.params.itemId);
  writeDB(db);
  res.json(dayLog);
});

// ═══════════════════════════════════════════════════
// PREMIUM ENDPOINTS
// ═══════════════════════════════════════════════════

// Premium durumu kontrol et
app.get("/api/premium/:userId", (req, res) => {
  const db = readDB();
  const user = db.users.find((u) => u.id === req.params.userId);
  if (!user) return res.status(404).json({ error: "Kullanıcı bulunamadı" });

  const isActive = user.isPremium && (!user.premiumExpiry || new Date(user.premiumExpiry) > new Date());
  res.json({
    isPremium: isActive,
    expiry: user.premiumExpiry,
    plans: {
      monthly: { price: 49, currency: "TRY", label: "Aylık — 49₺" },
      yearly: { price: 349, currency: "TRY", label: "Yıllık — 349₺ (aylık ~29₺)" },
    },
  });
});

// ═══════════════════════════════════════════════════
// STATS ENDPOINT
// ═══════════════════════════════════════════════════
app.get("/api/stats/:userId", (req, res) => {
  const db = readDB();
  const user = db.users.find((u) => u.id === req.params.userId);
  if (!user) return res.status(404).json({ error: "Kullanıcı bulunamadı" });

  const workouts = db.workouts.filter((w) => w.userId === user.id);
  const totalWorkouts = workouts.length;
  const totalCalories = workouts.reduce((a, w) => a + w.totalCalories, 0);
  const totalDamage = workouts.reduce((a, w) => a + w.totalDamage, 0);
  const bossesDefeated = db.boss_events.filter((e) => e.isDefeated).length;

  res.json({
    totalWorkouts,
    totalCalories,
    totalDamage,
    bossesDefeated,
    streak: user.streak,
    profXP: user.profXP,
    muscleXP: user.muscleXP,
    prRecords: user.prRecords,
    achievements: user.unlockedAchievements.length,
  });
});

// ═══════════════════════════════════════════════════
// DEV / ADMIN ENDPOINTS (sadece dev hesap kullanabilir)
// ═══════════════════════════════════════════════════

// Dev kontrolü middleware
function devOnly(req, res, next) {
  const devId = req.headers["x-dev-id"] || req.query.devId;
  if (!devId) return res.status(403).json({ error: "Dev erişimi gerekli" });
  const db = readDB();
  const user = db.users.find((u) => u.id === devId && u.isDev);
  if (!user) return res.status(403).json({ error: "Dev hesabı değil" });
  next();
}

// Kendine XP ekle
app.post("/api/dev/give-xp", devOnly, (req, res) => {
  const { userId, xp, muscle } = req.body;
  const db = readDB();
  const user = db.users.find((u) => u.id === userId);
  if (!user) return res.status(404).json({ error: "Kullanıcı bulunamadı" });

  if (muscle && user.muscleXP[muscle] !== undefined) {
    user.muscleXP[muscle] += Number(xp) || 0;
  }
  user.profXP += Number(xp) || 0;
  writeDB(db);
  const { password, ...safeUser } = user;
  res.json({ message: `+${xp} XP verildi`, user: safeUser });
});

// Başarım aç
app.post("/api/dev/unlock-achievement", devOnly, (req, res) => {
  const { userId, achievementId } = req.body;
  const db = readDB();
  const user = db.users.find((u) => u.id === userId);
  if (!user) return res.status(404).json({ error: "Kullanıcı bulunamadı" });

  if (achievementId === "all") {
    user.unlockedAchievements = ["awaken","centurion","balance","iron","punch","shadow","dawn","armor","titan_slayer","streak30"];
  } else if (!user.unlockedAchievements.includes(achievementId)) {
    user.unlockedAchievements.push(achievementId);
  }
  writeDB(db);
  const { password, ...safeUser } = user;
  res.json({ message: "Başarım açıldı", user: safeUser });
});

// Streak ayarla
app.post("/api/dev/set-streak", devOnly, (req, res) => {
  const { userId, streak } = req.body;
  const db = readDB();
  const user = db.users.find((u) => u.id === userId);
  if (!user) return res.status(404).json({ error: "Kullanıcı bulunamadı" });

  user.streak = Number(streak) || 0;
  writeDB(db);
  const { password, ...safeUser } = user;
  res.json({ message: `Streak: ${streak}`, user: safeUser });
});

// Boss spawn (dev versiyonu — istediğin boss'u çıkar)
app.post("/api/dev/spawn-boss", devOnly, (req, res) => {
  const { bossId, duration } = req.body;
  const db = readDB();

  // Aktif boss varsa kaldır
  db.boss_events.forEach((e) => {
    if (!e.isDefeated && new Date(e.endsAt) > new Date()) {
      e.endsAt = new Date().toISOString();
    }
  });

  const boss = BOSSES.find((b) => b.id === bossId);
  if (!boss) return res.status(400).json({ error: "Boss bulunamadı", available: BOSSES.map((b) => b.id) });

  const hours = Number(duration) || 4;
  const event = {
    id: uuid(),
    bossId: boss.id,
    name: boss.name,
    desc: boss.desc,
    maxHP: boss.hp,
    currentHP: boss.hp,
    tier: boss.tier,
    weak: boss.weak,
    color: boss.color,
    special: boss.special || null,
    xpReward: boss.xp,
    titleReward: boss.title,
    startsAt: new Date().toISOString(),
    endsAt: new Date(Date.now() + hours * 60 * 60 * 1000).toISOString(),
    participants: 0,
    isDefeated: false,
    defeatedAt: null,
  };

  db.boss_events.push(event);
  writeDB(db);
  res.json({ message: `${boss.name} spawn edildi! (${hours} saat)`, event });
});

// Boss'u instant öldür (test için)
app.post("/api/dev/kill-boss", devOnly, (req, res) => {
  const db = readDB();
  const active = db.boss_events.find((e) => !e.isDefeated && new Date(e.endsAt) > new Date());
  if (!active) return res.json({ message: "Aktif boss yok" });

  active.isDefeated = true;
  active.currentHP = 0;
  active.defeatedAt = new Date().toISOString();
  writeDB(db);
  res.json({ message: `${active.name} öldürüldü!`, event: active });
});

// Kullanıcıyı premium yap
app.post("/api/dev/set-premium", devOnly, (req, res) => {
  const { userId, months } = req.body;
  const db = readDB();
  const user = db.users.find((u) => u.id === userId);
  if (!user) return res.status(404).json({ error: "Kullanıcı bulunamadı" });

  user.isPremium = true;
  user.premiumExpiry = new Date(Date.now() + (Number(months) || 1) * 30 * 86400000).toISOString();
  writeDB(db);
  const { password, ...safeUser } = user;
  res.json({ message: `${months || 1} ay premium verildi`, user: safeUser });
});

// Tüm kullanıcıları listele
app.get("/api/dev/users", devOnly, (req, res) => {
  const db = readDB();
  const users = db.users.map((u) => ({
    id: u.id, name: u.name, email: u.email, class: u.class,
    profXP: u.profXP, streak: u.streak, isPremium: u.isPremium, isDev: u.isDev || false,
  }));
  res.json(users);
});

// Veritabanını sıfırla (DİKKAT!)
app.post("/api/dev/reset-db", devOnly, (req, res) => {
  const { confirm } = req.body;
  if (confirm !== "RESET") return res.status(400).json({ error: "Body'de confirm: 'RESET' gönder" });

  const db = readDB();
  db.workouts = [];
  db.food_logs = [];
  db.boss_events = [];
  db.boss_damage_logs = [];
  db.achievements_log = [];
  writeDB(db);
  res.json({ message: "Veritabanı sıfırlandı (kullanıcılar korundu)" });
});

// ═══════════════════════════════════════════════════
// HEALTH CHECK
// ═══════════════════════════════════════════════════
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", app: "GROWTH UP Backend", version: "1.0.0" });
});

// ═══════════════════════════════════════════════════
// START SERVER
// ═══════════════════════════════════════════════════
app.listen(PORT, () => {
  console.log(`
  ╔═══════════════════════════════════════╗
  ║     GROWTH UP Backend Çalışıyor!      ║
  ║     http://localhost:${PORT}             ║
  ╚═══════════════════════════════════════╝
  `);
});
