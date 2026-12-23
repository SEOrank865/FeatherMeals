window.featherDayNeed = (() => {
    const ACTIVITY = {
        sedentary: 1.2,
        light: 1.375,
        moderate: 1.55,
        very: 1.725,
        extra: 1.9
    };

    function bmr(weightLb, heightIn, age, sex) {
        const weightKg = weightLb * 0.453592;
        const heightCm = heightIn * 2.54;
        const base = (10 * weightKg) + (6.25 * heightCm) - (5 * age);
        return Math.round(sex === "male" ? base + 5 : base - 161);
    }

    function hikingCalories(miles, elevationFt, totalWeightLb, tempF) {
        const scale = totalWeightLb / 150;
        const distance = miles * 55 * scale;
        const climb = (elevationFt / 100) * 10 * scale;
        let temp = 1;
        if (tempF < 32) temp = 1.15;
        else if (tempF < 40) temp = 1.1;
        else if (tempF > 90) temp = 1.08;
        else if (tempF > 85) temp = 1.05;
        return Math.round((distance + climb) * temp);
    }

    function dayNeed(profile, day) {
        if (!profile.sex || !profile.age || !profile.weightLb || !profile.heightIn) {
            return null;
        }
        const maintenance = Math.round(bmr(profile.weightLb, profile.heightIn, profile.age, profile.sex) * (ACTIVITY[profile.activity] || 1.2));
        const hike = hikingCalories(day.miles || 0, day.elevation || 0, profile.weightLb + (day.pack ?? 30), day.temp ?? 70);
        const one = maintenance + hike;
        return {
            bmr: bmr(profile.weightLb, profile.heightIn, profile.age, profile.sex),
            maintenance,
            hike,
            one,
            group: one * profile.people
        };
    }

    return dayNeed;
})();
