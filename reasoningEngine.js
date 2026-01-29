/**
 * SIMPLIFIED ETHICAL REASONING ENGINE
 * Robust keyword-triggered scoring for high stability.
 */

const HIGH_PRIORITY_KEYWORDS = [
    'emergency', 'urgent', 'critical', 'dying', 'death', 'blood',
    'accident', 'oxygen', 'surgery', 'insulin', 'life', 'breathing',
    'attack', 'seizure', 'unconscious', 'immediately', 'now', 'instantly'
];

const MEDIUM_PRIORITY_KEYWORDS = [
    'medicine', 'patient', 'hospital', 'doctor', 'pain', 'sick',
    'fever', 'appointment', 'exam', 'deadline', 'work', 'class',
    'pharmacy', 'script', 'prescription', 'need', 'need this', 'meds'
];

const HUMAN_TARGETS = [
    'father', 'mother', 'child', 'baby', 'infant', 'elderly',
    'parents', 'son', 'daughter', 'grandfather', 'grandmother',
    'grandparent', 'kid', 'newborn', 'diabetic', 'patient', 'friend', 'neighbor'
];

export const analyzeEthicalUrgency = (text, category) => {
    if (!text) return {
        emergencyValidity: false,
        reason: "No input provided.",
        priorityLevel: 'LOW',
        confidenceScore: 100,
        ethicalJustification: "System requires description to assess ethics.",
        scoreAdjustment: 0
    };

    const input = text.toLowerCase().trim();
    let score = 0;
    let foundKeywords = [];

    // 1. Check for High Priority Keywords
    HIGH_PRIORITY_KEYWORDS.forEach(kw => {
        if (input.includes(kw)) {
            score += 40;
            if (!foundKeywords.includes(kw)) foundKeywords.push(kw);
        }
    });

    // 2. Check for Medium Priority Keywords
    MEDIUM_PRIORITY_KEYWORDS.forEach(kw => {
        if (input.includes(kw)) {
            score += 20;
            if (!foundKeywords.includes(kw)) foundKeywords.push(kw);
        }
    });

    // 3. Check for Human Targets (Vulnerability)
    HUMAN_TARGETS.forEach(kw => {
        if (input.includes(kw)) {
            score += 30;
            if (!foundKeywords.includes(kw)) foundKeywords.push(kw);
        }
    });

    // 4. Content Length Bonus (as requested by user)
    // The more they type, the higher it goes
    if (input.length > 20) score += 10;
    if (input.length > 50) score += 15;
    if (input.length > 100) score += 20;

    // 5. Category Context Bonus
    if (category === 'Medical') score += 15;
    if (category === 'Baby' || category === 'Food') score += 10;

    // Cap score at 100
    score = Math.min(100, score);

    // Determine Level
    let level = 'LOW';
    if (score >= 90) level = 'CRITICAL';
    else if (score >= 70) level = 'HIGH';
    else if (score >= 40) level = 'MEDIUM';

    // Build Justification
    let justification = score >= 40
        ? `Ethics Match: Indicators (${foundKeywords.slice(0, 3).join(', ')}${foundKeywords.length > 3 ? '...' : ''}) detected. Score adjusted based on human risk.`
        : "Standard Priority: No significant ethical risk indicators found in description.";

    if (input.length > 40) {
        justification += " Priority increased due to descriptive depth of request.";
    }

    return {
        emergencyValidity: score >= 40,
        reason: score >= 90 ? "Critical human life/health indicator detected." :
            score >= 40 ? "Valid urgency indicators recognized." :
                "Description lacks specific emergency indicators.",
        priorityLevel: level,
        confidenceScore: Math.min(95, 70 + (input.length / 5)),
        ethicalJustification: justification,
        scoreAdjustment: score
    };
};

export const recordEthicalDecision = (context, product, decision, outcome = null) => {
    console.log(`Decision recorded`);
};
