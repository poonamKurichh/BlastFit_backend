const Exercise = require('../models/exercise');
const UserExerciseHistory = require('../models/userExerciseHistory');
const { contraindicationsMap, exerciseTaggingProfiles } = require('./contraindicationsMap');

// --- Helper Functions ---

function isContraindicated(ex, limitations = [], gender) {
  const title = ex.title.toLowerCase();
  for (const lim of limitations) {
    const cond = contraindicationsMap.find(c =>
      c.condition.toLowerCase() === lim.toLowerCase() ||
      c.aliases?.some(a => lim.toLowerCase().includes(a.toLowerCase()))
    );
    if (cond?.keywords?.some(kw => title.includes(kw))) return true;
  }
  if (gender === 'female' && title.includes('barbell overhead press')) return true;
  return false;
}

function enrichExercise(ex) {
  const base = ex.toObject ? ex.toObject() : { ...ex };
  const title = base.title.toLowerCase();
  const profile = exerciseTaggingProfiles.find(p =>
    p.match?.some(m => title.includes(m)) ||
    p.titleContains?.some(tc => title.includes(tc))
  );
  return profile ? { ...base, ...profile } : base;
}

function prioritizeExercises(list, prefs = []) {
  return list.sort((a, b) => {
    const aMatch = prefs.some(p => a.muscles?.toLowerCase().includes(p));
    const bMatch = prefs.some(p => b.muscles?.toLowerCase().includes(p));
    return aMatch === bMatch ? 0 : aMatch ? -1 : 1;
  });
}

const METs = {
  'Burpees': 8,
  'Dumbbell Walking Lunge': 5,
  'Mountain Climbers': 8,
  'Jumping Jacks': 8,
  'Plank Hold (on Elbows)': 3,
  'Pushup Burnout': 6,
  'Jump Squats': 7
};

function estimateCalories(sets, reps, weight = 70, title = '') {
  const met = METs[title] || 4;
  const minutes = (sets * reps * 0.5) / 60;
  return Math.round((met * 3.5 * weight * minutes) / 200);
}

// Utility to pick unused mains
function selectMainExercises(mains, usedSet, count) {
  return mains.filter(m => !usedSet.has(m._id.toString())).slice(0, count);
}

// --- Main Generation Function ---

module.exports = async function generateWorkoutPlan(user) {
  const {
    _id: userId,
    workoutDaysPerWeek,
    exercisePreferences = [],
    fitnessExperience,
    calorieGoalPerDay,
    physicalLimitation,
    gender,
    weight: weightKg = 70,
    primaryFitnessGoal
  } = user;

  const prefs = exercisePreferences.flat().map(p => p.toLowerCase());
  const limitations = Array.isArray(physicalLimitation)
    ? physicalLimitation
    : JSON.parse(physicalLimitation || '[]');

  const phasePlan = fitnessExperience
    ? ['Intermediate', 'Intermediate', 'Experienced', 'Experienced']
    : ['Beginner', 'Beginner', 'Beginner', 'Beginner'];

  const raw = await Exercise.find({});
  const safe = raw.filter(ex => !isContraindicated(ex, limitations, gender));

  const warmups = safe.filter(ex => ex.type === 'warmup');
  const finishers = safe.filter(ex => ex.type === 'finisher');
  let mains = safe.filter(ex => ex.type === 'main');

  mains = prioritizeExercises(mains.map(enrichExercise), prefs);
  warmups.forEach(enrichExercise);
  finishers.forEach(enrichExercise);

  const histDoc = await UserExerciseHistory.findOne({ userId }).lean();
  const history = histDoc?.history || {};
  const usedMainIds = new Set();

  const blocks = [];
  let totalCalories = 0;

  for (let week = 1; week <= 4; week++) {
    const weekIdx = week - 1;
    const setsReps = week <= 2
      ? { sets: 3, reps: 12 }
      : week <= 3
      ? { sets: 4, reps: 10 }
      : { sets: 5, reps: 8 };

    const perSession = phasePlan[weekIdx] === 'Beginner'
      ? 1
      : phasePlan[weekIdx] === 'Intermediate'
      ? 2
      : 3;

    const sessions = [];

    for (let day = 0; day < workoutDaysPerWeek; day++) {
      const idx = (weekIdx * workoutDaysPerWeek) + day;

      const rawMain = selectMainExercises(mains, usedMainIds, perSession);
      if (!rawMain.length) continue;

      const wsel = (warmups.length >= 2)
        ? [warmups[idx % warmups.length], warmups[(idx + 1) % warmups.length]]
        : rawMain.slice(0, 2).map(m => ({ ...m, phase: 'warmup', sets: 1, reps: 5 }));

      const fsel = (finishers.length >= 2)
        ? [finishers[idx % finishers.length], finishers[(idx + 1) % finishers.length]]
        : rawMain.slice(-2).map(m => ({ ...m, phase: 'finisher', sets: 1, reps: 10 }));

      const exercises = [];

      wsel.forEach(w => {
        if (w) exercises.push({
          phase: 'warmup',
          _id: w._id,
          title: w.title,
          img: w.img,
          sets: w.sets || 1,
          reps: w.reps || 5
        });
      });

      rawMain.forEach(m => {
        const prev = history[m._id]?.reps || setsReps.reps;
        const reps = Math.min(prev + 1, setsReps.reps);
        exercises.push({
          phase: 'main',
          _id: m._id,
          title: m.title,
          img: m.img,
          sets: setsReps.sets,
          reps
        });
        usedMainIds.add(m._id.toString());
        history[m._id] = { sets: setsReps.sets, reps };
      });

      fsel.forEach(f => {
        if (f) exercises.push({
          phase: 'finisher',
          _id: f._id,
          title: f.title,
          img: f.img,
          sets: f.sets || 1,
          reps: f.reps || 10
        });
      });

      const sessionCalories = exercises.reduce(
        (sum, ex) => sum + estimateCalories(ex.sets, ex.reps, weightKg, ex.title),
        0
      );

      totalCalories += sessionCalories;
      sessions.push({
        day: `Day ${day + 1}`,
        calories: sessionCalories,
        exercises
      });
    }

    blocks.push({ name: `Week ${week}`, sessions });
  }

  await UserExerciseHistory.findOneAndUpdate(
    { userId },
    { userId, history },
    { upsert: true }
  );

  const totalDays = workoutDaysPerWeek * 4;
  const expected = (calorieGoalPerDay || 0) * totalDays;
  const deficit = expected - totalCalories;

  return {
    goal: primaryFitnessGoal || 'General Fitness',
    frequency: workoutDaysPerWeek,
    musclePriority: prefs,
    blocks,
    caloriesBurnedTotal: totalCalories,
    caloriesBurnedPerDay: Math.round(totalCalories / totalDays),
    calorieDeficit: deficit,
    meetsCalorieGoal: totalCalories >= expected,
    message: "🩺 This is a recommendation only — consult your physician."
  };
};
