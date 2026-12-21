import React, { useState, useEffect } from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import {
  ArrowRight,
  ArrowLeft,
  Check,
  Shield,
  Sparkles,
  User,
  Calendar,
  Target,
  Zap,
  RotateCcw,
  Award,
  Briefcase,
  Search,
  Plus,
  Clock,
  Sun,
  Moon,
  Sunset,
  Sunrise,
  BookOpen,
  Code,
  GraduationCap,
  Dumbbell,
  Compass,
  Laptop,
  CheckCircle2,
} from 'lucide-react';
import { GenderOption, ExperienceLevel, UserRoutineProfile } from '../../types/system';
import { findSavedProfile, SavedProfileRecord } from '../../logic/profileDatabase';
import { getAvatarImage } from '../../utils/avatar';
import { ROLE_OPTIONS } from '../../data/roles';
import { validateBirthDate, validateProfile } from '../../logic/progressionAuthority';
import imgLevel1 from '../../assets/images/jinwoo_level1_awakened_1790960021383.jpg';
import { SystemSigil } from '../common/SystemSigil';

interface AwakeningScreenProps {
  onComplete?: () => void;
}

const GOAL_OPTIONS = [
  'Fitness & Strength',
  'Academic Mastery',
  'Career & Skill Growth',
  'Iron Discipline',
  'Deep Work & Focus',
  'Optimal Health & Sleep',
  'Personal Mastery',
  'Custom goal',
];

const HABIT_OPTIONS = [
  'Morning Workout',
  'Daily Technical/Book Reading',
  'Deep Focus Study Block',
  'Optimal 2.5L Hydration',
  'Clean Diet & Nutrition',
  'Early Wake Protocol',
  'Daily Routine Planning',
  'Meditation & Stillness',
];

const CONSTRAINT_OPTIONS = [
  'Afternoon Energy Dip',
  'Long Commute Time',
  'Screen & Phone Fatigue',
  'Unpredictable Work Shifts',
  'Family & Home Obligations',
  'High Stress / Brain Fog',
  'Irregular Sleep Schedule',
];

type SetupStep =
  | 'boot'
  | 'name'
  | 'matchPrompt'
  | 'gender'
  | 'dob'
  | 'role'
  | 'routine_core'
  | 'routine_commitments'
  | 'role_specific'
  | 'goals_habits'
  | 'calibrating'
  | 'ready'
  | 'restoredReady';

export const AwakeningScreen: React.FC<AwakeningScreenProps> = ({ onComplete }) => {
  const { initializeUser, restoreUserProfile, setActiveScreen } = useSystem();
  const [step, setStep] = useState<SetupStep>('boot');
  const [bootLines, setBootLines] = useState<string[]>([]);

  // 1. Basic Demographics
  const [name, setName] = useState('');
  const [gender, setGender] = useState<GenderOption>('Male');
  const [dob, setDob] = useState('');
  const [dobError, setDobError] = useState<string | null>(null);
  const [role, setRole] = useState<string>('Software Developer');
  const [customRole, setCustomRole] = useState<string>('');
  const [roleSearchQuery, setRoleSearchQuery] = useState<string>('');

  // 2. Core Routine Planning (Basic Information)
  const [field, setField] = useState('Computer Science & Software');
  const [wakeTime, setWakeTime] = useState('06:30');
  const [sleepTime, setSleepTime] = useState('23:00');
  const [preferredProductiveTime, setPreferredProductiveTime] = useState('Morning Prime (09:00 - 13:00)');
  const [availableFreeTime, setAvailableFreeTime] = useState('2 - 4 hours');
  const [fixedCommitments, setFixedCommitments] = useState('9 AM - 5 PM Work / Study Schedule');
  const [importantResponsibilities, setImportantResponsibilities] = useState('Work projects, personal health, family commitments');
  const [selectedConstraints, setSelectedConstraints] = useState<string[]>(['Afternoon Energy Dip', 'Screen & Phone Fatigue']);
  const [customConstraint, setCustomConstraint] = useState('');

  // 3. Role-Specific States
  // Student
  const [classYearSemester, setClassYearSemester] = useState('Undergraduate (Year 2/3)');
  const [studentSubjects, setStudentSubjects] = useState('Computer Science, Mathematics, Physics');
  const [classSchedule, setClassSchedule] = useState('Morning Classes (8am - 1pm)');
  const [difficultSubjects, setDifficultSubjects] = useState('Data Structures & Algorithms');
  const [examDates, setExamDates] = useState('Midterms in 4 weeks');
  const [studyGoals, setStudyGoals] = useState('Maintain top 5% GPA and complete daily problem sets');

  // Developer / Engineer
  const [developerField, setDeveloperField] = useState('Full-Stack Web (TS/React/Node)');
  const [workStudyStatus, setWorkStudyStatus] = useState('Full-Time Software Engineer');
  const [workingHours, setWorkingHours] = useState('9:00 AM - 5:30 PM');
  const [workMode, setWorkMode] = useState('Remote');
  const [commuteTime, setCommuteTime] = useState('Zero (Remote / Home)');
  const [skillsToImprove, setSkillsToImprove] = useState('System Design, DSA / LeetCode, Cloud Infra');
  const [careerGoals, setCareerGoals] = useState('Promote to Senior Engineer and build SaaS side-products');

  // Teacher
  const [teacherSubjects, setTeacherSubjects] = useState('High School STEM / Mathematics');
  const [teacherWorkingHours, setTeacherWorkingHours] = useState('7:30 AM - 3:30 PM');
  const [classPrepTime, setClassPrepTime] = useState('1 - 2 hours daily');
  const [gradingWorkload, setGradingWorkload] = useState('Moderate (4-8 hours weekly)');
  const [teacherProfessionalGoals, setTeacherProfessionalGoals] = useState('Refine digital interactive curriculum and maintain work-life boundaries');

  // Athlete
  const [athleteSport, setAthleteSport] = useState('Calisthenics & Strength Conditioning');
  const [trainingSchedule, setTrainingSchedule] = useState('Morning Window (06:30 - 08:00)');
  const [trainingFrequency, setTrainingFrequency] = useState('5 - 6 sessions per week');
  const [competitionGoals, setCompetitionGoals] = useState('Achieve new personal strength PRs and sub-12% body fat');
  const [recoveryRequirements, setRecoveryRequirements] = useState('8.5h uninterrupted sleep, daily mobility, 150g+ protein target');

  // Job Seeker
  const [targetJob, setTargetJob] = useState('Senior Frontend / Full-Stack Engineer');
  const [jobSeekerSkills, setJobSeekerSkills] = useState('React, TypeScript, System Design, Live Mock Interviews');
  const [applicationGoals, setApplicationGoals] = useState('5 - 10 tailored applications per week');
  const [interviewPrep, setInterviewPrep] = useState('Daily 1h LeetCode + Behavioral STAR story practice');
  const [certificationStudyGoals, setCertificationStudyGoals] = useState('AWS Solutions Architect certification + Portfolio project');

  // Freelancer / Creator
  const [freelancerWorkType, setFreelancerWorkType] = useState('UI/UX Design & Full-Stack Development');
  const [clientWorkload, setClientWorkload] = useState('2 - 3 active client projects');
  const [deadlines, setDeadlines] = useState('Bi-weekly sprint deliveries');
  const [freelancerHours, setFreelancerHours] = useState('Flexible 6-8h focus blocks');
  const [deepWorkPreference, setDeepWorkPreference] = useState('2-hour uninterrupted morning focus block');

  // Other / Custom
  const [customFocusArea, setCustomFocusArea] = useState('');
  const [customKeyObjectives, setCustomKeyObjectives] = useState('');
  const [customSkillsToBuild, setCustomSkillsToBuild] = useState('');

  // 4. Goals & Habits
  const [selectedGoals, setSelectedGoals] = useState<string[]>(['Fitness & Strength', 'Career & Skill Growth', 'Iron Discipline']);
  const [selectedHabits, setSelectedHabits] = useState<string[]>(['Morning Workout', 'Deep Focus Study Block', 'Optimal 2.5L Hydration']);
  const [customGoalText, setCustomGoalText] = useState('');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>('Beginner');

  // Matched previous profile
  const [matchedProfile, setMatchedProfile] = useState<SavedProfileRecord | null>(null);

  // Boot sequence lines
  const sequenceLines = [
    'SYSTEM INITIALIZATION',
    'CHECKING USER PROFILE...',
    'CHECKING PROGRESSION CORE...',
    'INITIALIZING QUEST ENGINE...',
    'INITIALIZING STAT SYSTEM...',
    'INITIALIZING REWARD SYSTEM...',
    'SYSTEM READY',
    'AWAITING HUNTER DESIGNATION',
  ];

  useEffect(() => {
    let index = 0;
    playSound.questComplete();

    const interval = setInterval(() => {
      if (index < sequenceLines.length) {
        const nextLine = sequenceLines[index];
        setBootLines(prev => [...prev, nextLine]);
        index++;
      } else {
        clearInterval(interval);
        setTimeout(() => {
          setStep('name');
        }, 700);
      }
    }, 240);

    return () => clearInterval(interval);
  }, []);

  // Determine role category for adaptive questionnaire
  const getRoleCategory = (): 'student' | 'developer' | 'teacher' | 'athlete' | 'job_seeker' | 'freelancer' | 'other' => {
    const r = (role === 'Other' ? customRole : role || '').toLowerCase();
    if (r.includes('student') || r.includes('aspirant') || r.includes('school') || r.includes('college')) return 'student';
    if (r.includes('developer') || r.includes('engineer') || r.includes('programmer') || r.includes('coder') || r.includes('software')) return 'developer';
    if (r.includes('teacher') || r.includes('professor') || r.includes('lecturer') || r.includes('tutor') || r.includes('educator')) return 'teacher';
    if (r.includes('athlete') || r.includes('sports') || r.includes('fitness') || r.includes('trainer')) return 'athlete';
    if (r.includes('job seeker') || r.includes('unemployed') || r.includes('looking for job')) return 'job_seeker';
    if (r.includes('freelancer') || r.includes('designer') || r.includes('writer') || r.includes('artist') || r.includes('creator') || r.includes('entrepreneur') || r.includes('business owner')) return 'freelancer';
    return 'other';
  };

  const roleCategory = getRoleCategory();

  const handleCheckNameProceed = () => {
    if (!name.trim()) return;
    playSound.tap();

    const found = findSavedProfile(name.trim());
    if (found) {
      setMatchedProfile(found);
      setStep('matchPrompt');
    } else {
      setStep('gender');
    }
  };

  const handleRestoreAction = () => {
    if (!matchedProfile) return;
    playSound.questComplete();
    restoreUserProfile(matchedProfile);
    setStep('calibrating');
    setTimeout(() => {
      setStep('restoredReady');
    }, 1600);
  };

  const handleStartNewAction = () => {
    playSound.tap();
    setMatchedProfile(null);
    setStep('gender');
  };

  const handleToggleGoal = (goal: string) => {
    playSound.tap();
    if (selectedGoals.includes(goal)) {
      if (selectedGoals.length > 1) {
        setSelectedGoals(prev => prev.filter(g => g !== goal));
      }
    } else {
      setSelectedGoals(prev => [...prev, goal]);
    }
  };

  const handleToggleHabit = (h: string) => {
    playSound.tap();
    if (selectedHabits.includes(h)) {
      if (selectedHabits.length > 1) {
        setSelectedHabits(prev => prev.filter(item => item !== h));
      }
    } else {
      setSelectedHabits(prev => [...prev, h]);
    }
  };

  const handleToggleConstraint = (c: string) => {
    playSound.tap();
    if (selectedConstraints.includes(c)) {
      setSelectedConstraints(prev => prev.filter(item => item !== c));
    } else {
      setSelectedConstraints(prev => [...prev, c]);
    }
  };

  const handleFinalSubmit = () => {
    playSound.levelUp();
    setStep('calibrating');

    const finalGoals = selectedGoals.map(g =>
      g === 'Custom goal' && customGoalText.trim() ? customGoalText.trim() : g
    );

    const allConstraints = [...selectedConstraints];
    if (customConstraint.trim()) {
      allConstraints.push(customConstraint.trim());
    }

    const compiledRoutineProfile: UserRoutineProfile = {
      role: role.trim() || undefined,
      field: field.trim() || undefined,
      mainGoals: finalGoals,
      wakeTime,
      sleepTime,
      fixedCommitments: fixedCommitments.trim() || undefined,
      availableFreeTime,
      preferredProductiveTime,
      currentHabits: selectedHabits,
      importantResponsibilities: importantResponsibilities.trim() || undefined,
      constraints: allConstraints.join(', ') || undefined,
    };

    // Attach role-specific data
    if (roleCategory === 'student') {
      compiledRoutineProfile.studentDetails = {
        classYearSemester: classYearSemester.trim() || undefined,
        subjects: studentSubjects.trim() || undefined,
        classSchedule: classSchedule.trim() || undefined,
        difficultSubjects: difficultSubjects.trim() || undefined,
        examDates: examDates.trim() || undefined,
        studyGoals: studyGoals.trim() || undefined,
      };
    } else if (roleCategory === 'developer') {
      compiledRoutineProfile.developerDetails = {
        techField: developerField.trim() || undefined,
        workStudyStatus: workStudyStatus.trim() || undefined,
        workingHours: workingHours.trim() || undefined,
        workMode: workMode.trim() || undefined,
        commuteTime: commuteTime.trim() || undefined,
        skillsToImprove: skillsToImprove.trim() || undefined,
        careerGoals: careerGoals.trim() || undefined,
      };
    } else if (roleCategory === 'teacher') {
      compiledRoutineProfile.teacherDetails = {
        subjectsTaught: teacherSubjects.trim() || undefined,
        workingHours: teacherWorkingHours.trim() || undefined,
        classPrepTime: classPrepTime.trim() || undefined,
        gradingWorkload: gradingWorkload.trim() || undefined,
        professionalGoals: teacherProfessionalGoals.trim() || undefined,
      };
    } else if (roleCategory === 'athlete') {
      compiledRoutineProfile.athleteDetails = {
        sport: athleteSport.trim() || undefined,
        trainingSchedule: trainingSchedule.trim() || undefined,
        trainingFrequency: trainingFrequency.trim() || undefined,
        competitionGoals: competitionGoals.trim() || undefined,
        recoveryRequirements: recoveryRequirements.trim() || undefined,
      };
    } else if (roleCategory === 'job_seeker') {
      compiledRoutineProfile.jobSeekerDetails = {
        targetJob: targetJob.trim() || undefined,
        skills: jobSeekerSkills.trim() || undefined,
        applicationGoals: applicationGoals.trim() || undefined,
        interviewPrep: interviewPrep.trim() || undefined,
        certificationStudyGoals: certificationStudyGoals.trim() || undefined,
      };
    } else if (roleCategory === 'freelancer') {
      compiledRoutineProfile.freelancerDetails = {
        typeOfWork: freelancerWorkType.trim() || undefined,
        clientWorkload: clientWorkload.trim() || undefined,
        deadlines: deadlines.trim() || undefined,
        workingHours: freelancerHours.trim() || undefined,
        deepWorkPreference: deepWorkPreference.trim() || undefined,
      };
    } else {
      compiledRoutineProfile.customRoleDetails = {
        focusArea: customFocusArea.trim() || field.trim() || undefined,
        keyObjectives: customKeyObjectives.trim() || undefined,
        skillsToBuild: customSkillsToBuild.trim() || undefined,
      };
    }

    setTimeout(() => {
      // Domain-level validation: never trust a disabled button alone.
      const verdict = validateProfile(
        {
          name: name.trim(),
          dob: dob.trim(),
          gender: gender?.trim(),
          role: role.trim(),
          customRole: role === 'Other' ? customRole.trim() : undefined,
          goals: finalGoals,
        },
        'onboarding'
      );

      if (!verdict.ok) {
        playSound.error();
        if (verdict.code === 'INVALID_VALUE' && /birth|date/i.test(verdict.message)) {
          setDobError(verdict.message);
          setStep('dob');
        } else if (/name/i.test(verdict.message)) {
          setStep('name');
        } else if (/gender/i.test(verdict.message)) {
          setStep('gender');
        } else {
          setStep('role');
        }
        return;
      }

      initializeUser({
        name: name.trim() || 'Hunter',
        gender,
        dob: dob.trim() || undefined,
        role: role.trim() || undefined,
        customRole: role === 'Other' && customRole.trim() ? customRole.trim() : undefined,
        goals: finalGoals,
        preferredCategories: selectedHabits,
        experienceLevel,
        routineProfile: compiledRoutineProfile,
      });
      setStep('ready');
    }, 1800);
  };

  const handleEnterHome = () => {
    playSound.questComplete();
    if (onComplete) {
      onComplete();
    } else {
      setActiveScreen('home');
    }
  };

  const getStepNumber = () => {
    switch (step) {
      case 'name': return 1;
      case 'gender': return 2;
      case 'dob': return 3;
      case 'role': return 4;
      case 'routine_core': return 5;
      case 'routine_commitments': return 6;
      case 'role_specific': return 7;
      case 'goals_habits': return 8;
      default: return 0;
    }
  };

  const currentStepNum = getStepNumber();
  const totalStages = 8;

  return (
    <div className="fixed inset-0 z-50 bg-[#121318] text-[#E3E1E9] flex flex-col items-center justify-between px-4 py-6 overflow-y-auto select-none animate-sys-fade">
      {/* Void Ground: radial gold blooms bleeding from top center */}
      <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-96 h-96 bg-[#F2CA50]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-80 h-80 bg-[#E3C46B]/5 rounded-full blur-2xl pointer-events-none" />
      <div className="absolute inset-0 scanlines pointer-events-none opacity-70" />

      {/* TOP HEADER / STEP INDICATOR */}
      <div className="relative z-10 w-full max-w-sm flex items-center justify-between min-h-[32px]">
        {currentStepNum > 0 ? (
          <>
            <div className="flex items-center gap-2">
              {currentStepNum > 1 && (
                <button
                  onClick={() => {
                    playSound.tap();
                    if (step === 'gender') setStep('name');
                    if (step === 'dob') setStep('gender');
                    if (step === 'role') setStep('dob');
                    if (step === 'routine_core') setStep('role');
                    if (step === 'routine_commitments') setStep('routine_core');
                    if (step === 'role_specific') setStep('routine_commitments');
                    if (step === 'goals_habits') setStep('role_specific');
                  }}
                  className="w-7 h-7 rounded-lg bg-[#1A1B21] border border-[#292A2F] flex items-center justify-center text-[#99907C] hover:text-[#F2CA50] hover:border-[#8C7323] transition-colors cursor-pointer"
                  title="Previous calibration stage"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              )}
              <span className="sys-tag sys-tag-primary">
                Calibration Stage {currentStepNum} / {totalStages}
              </span>
            </div>

            {/* Segmented Step Progress Bar */}
            <div className="flex items-center gap-1">
              {Array.from({ length: totalStages }).map((_, idx) => {
                const i = idx + 1;
                return (
                  <div
                    key={i}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      i === currentStepNum
                        ? 'w-5 bg-[#F2CA50] shadow-[0_0_8px_rgba(242,202,80,0.7)]'
                        : i < currentStepNum
                        ? 'w-2 bg-[#D4AF37]/40'
                        : 'w-2 bg-[#292A2F]'
                    }`}
                  />
                );
              })}
            </div>
          </>
        ) : (
          <div />
        )}
      </div>

      {/* MAIN CONTAINER CONTENT */}
      <div className="relative z-10 w-full max-w-sm flex-1 flex flex-col justify-center my-auto py-6">

        {/* ---------------- 0. BOOT SEQUENCE ---------------- */}
        {step === 'boot' && (
          <div className="flex flex-col items-center text-center animate-sys-fade">
            {/* Sacred sigil with rotating rune rings */}
            <div className="relative flex items-center justify-center w-64 h-64">
              <svg
                className="absolute inset-0 w-full h-full opacity-30 text-[#F2CA50] pointer-events-none"
                style={{ animation: 'sys-spin 60s linear infinite' }}
                viewBox="0 0 200 200"
              >
                <circle cx="100" cy="100" r="95" fill="none" stroke="currentColor" strokeDasharray="4 6" strokeWidth="0.75" />
                <circle cx="100" cy="100" r="82" fill="none" stroke="currentColor" strokeWidth="0.5" />
                <path d="M100 5 L100 20 M100 180 L100 195 M5 100 L20 100 M180 100 L195 100" stroke="currentColor" strokeWidth="0.75" />
              </svg>
              <svg
                className="absolute inset-4 w-56 h-56 opacity-25 text-[#E3C46B] pointer-events-none"
                style={{ animation: 'sys-spin 40s linear infinite reverse' }}
                viewBox="0 0 160 160"
              >
                <polygon fill="none" points="80,10 150,80 80,150 10,80" stroke="currentColor" strokeWidth="0.75" />
                <circle cx="80" cy="80" r="62" fill="none" stroke="currentColor" strokeDasharray="2 4" strokeWidth="0.5" />
              </svg>

              <div className="relative z-10 w-44 h-44 rounded-xl flex items-center justify-center p-3 bg-[#0D0E13]/80 backdrop-blur-md shadow-xl">
                <SystemSigil className="w-full h-full text-[#F2CA50] drop-shadow-[0_0_16px_rgba(242,202,80,0.55)]" />
              </div>

              <div className="absolute -bottom-3 z-20 flex items-center gap-1.5 px-3 py-1 bg-[#292A2F] rounded-full shadow-md">
                <Check className="w-3.5 h-3.5 text-[#F2CA50]" />
                <span className="sys-tag text-on-surface">E-Rank Candidate Confirmed</span>
              </div>
            </div>

            {/* Protocol pill */}
            <div className="flex items-center gap-2 mt-6 px-3 py-1 bg-[#292A2F] rounded-full shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-[#F2CA50] animate-pulse" />
              <span className="sys-tag tracking-[0.15em]">[SYSTEM PROTOCOL // INITIATION]</span>
            </div>

            {/* Boot log */}
            <div className="w-full mt-4 p-4 rounded-xl bg-[#1E1F25]/90 border border-[#292A2F] text-left space-y-1.5">
              {bootLines.map((line, idx) => {
                const isHighlight =
                  line === 'SYSTEM INITIALIZATION' ||
                  line === 'SYSTEM READY' ||
                  line === 'AWAITING HUNTER DESIGNATION';
                return (
                  <div key={idx} className={`sys-tag transition-all duration-300 ${isHighlight ? 'text-[#F2CA50] font-bold' : ''}`}>
                    <span className="text-[#4D4635] mr-2">&gt;</span>
                    {line}
                  </div>
                );
              })}
            </div>

            <button
              onClick={() => {
                playSound.tap();
                setStep('name');
              }}
              className="mt-4 text-[11px] font-technical text-[#6B6A72] hover:text-[#F2CA50] block cursor-pointer transition-colors"
            >
              [ Skip Sequence & Begin ]
            </button>
          </div>
        )}

        {/* ---------------- 1. CODE NAME ---------------- */}
        {step === 'name' && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="space-y-1.5 text-left">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-cyan-400" />
                <span className="text-[10px] font-technical text-cyan-400 uppercase tracking-widest font-bold">
                  Hunter Identification
                </span>
              </div>
              <h1 className="text-2xl font-display font-black text-[#E3E1E9] tracking-wide">
                ENTER DESIGNATION
              </h1>
              <p className="text-xs text-[#99907C] font-body leading-relaxed">
                Provide your hunter code name to register into the system database.
              </p>
            </div>

            <div className="space-y-2">
              <div className="relative">
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleCheckNameProceed()}
                  placeholder="e.g. Sung Jin-Woo / Heenry"
                  autoFocus
                  className="w-full px-4 py-3.5 rounded-2xl bg-[#0D0E13] border border-cyan-500/30 text-[#E3E1E9] placeholder-slate-600 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 font-body text-sm transition-all"
                />
              </div>
            </div>

            <button
              disabled={!name.trim()}
              onClick={handleCheckNameProceed}
              className={`w-full py-3.5 rounded-2xl font-technical text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer ${
                name.trim()
                  ? 'bg-[#D4AF37] text-[#3C2F00] hover:bg-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.3)] active:scale-[0.99]'
                  : 'bg-[#1E1F25] text-[#6B6A72] border border-[#292A2F] cursor-not-allowed'
              }`}
            >
              <span>Initialize Calibration</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ---------------- MATCH PROMPT (ARCHIVED PROFILE RESTORE) ---------------- */}
        {step === 'matchPrompt' && matchedProfile && (
          <div className="space-y-5 animate-in fade-in duration-300 text-left">
            <div className="p-4 rounded-2xl bg-cyan-950/30 border border-cyan-500/40 space-y-3">
              <div className="flex items-center gap-2 text-cyan-300">
                <RotateCcw className="w-4 h-4 text-cyan-400" />
                <span className="text-[10px] font-technical uppercase font-bold tracking-wider">
                  Previous Archive Record Detected
                </span>
              </div>
              <h2 className="text-lg font-display font-bold text-[#E3E1E9]">
                Hunter Profile Found: {matchedProfile.name}
              </h2>
              <div className="grid grid-cols-2 gap-2 text-xs font-technical bg-[#0D0E13] p-2.5 rounded-xl border border-[#292A2F]">
                <div>
                  <span className="text-[#99907C] block text-[9px] uppercase">RANK / LEVEL</span>
                  <span className="text-cyan-300 font-bold block">Level {matchedProfile.previousLevel}</span>
                </div>
                <div>
                  <span className="text-[#99907C] block text-[9px] uppercase">DESIGNATION</span>
                  <span className="text-[#E3E1E9] font-bold block truncate">{matchedProfile.title || 'Awakened'}</span>
                </div>
              </div>
              <p className="text-[11px] text-[#99907C] font-body">
                Would you like to restore your saved Hunter progress, or start fresh with a clean Level 1 profile?
              </p>
            </div>

            <div className="space-y-2">
              <button
                onClick={handleRestoreAction}
                className="w-full py-3 rounded-2xl bg-[#D4AF37] text-[#3C2F00] hover:bg-cyan-400 font-technical text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_16px_rgba(6,182,212,0.3)] cursor-pointer"
              >
                <span>Restore Hunter Progress</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={handleStartNewAction}
                className="w-full py-2.5 rounded-2xl bg-[#1E1F25] hover:bg-white/10 text-[#99907C] hover:text-[#E3E1E9] border border-[#292A2F] font-technical text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
              >
                Start Fresh (Level 1 E-Rank)
              </button>
            </div>
          </div>
        )}

        {/* ---------------- 2. GENDER CALIBRATION ---------------- */}
        {step === 'gender' && (
          <div className="space-y-5 animate-in fade-in duration-300 text-left">
            <div className="space-y-1">
              <span className="text-[10px] font-technical text-cyan-400 uppercase tracking-widest font-bold">
                Physiological Parameter
              </span>
              <h2 className="text-xl font-display font-black text-[#E3E1E9]">
                SELECT PHYSIQUE
              </h2>
              <p className="text-xs text-[#99907C] font-body">
                Calibrate your system avatar archetype.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 font-technical text-xs">
              {(['Male', 'Female', 'Other', 'Prefer not to say'] as GenderOption[]).map(g => (
                <button
                  key={g}
                  onClick={() => {
                    playSound.tap();
                    setGender(g);
                  }}
                  className={`p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                    gender === g
                      ? 'bg-cyan-950/40 border-cyan-400 text-cyan-200 shadow-[0_0_12px_rgba(6,182,212,0.2)]'
                      : 'mat-surface border-[#292A2F] text-slate-300 hover:border-[#34343A]'
                  }`}
                >
                  <span className="font-semibold">{g}</span>
                  {gender === g && <Check className="w-3.5 h-3.5 text-cyan-400" />}
                </button>
              ))}
            </div>

            <button
              onClick={() => {
                playSound.tap();
                setStep('dob');
              }}
              className="w-full py-3.5 rounded-2xl bg-[#D4AF37] text-[#3C2F00] hover:bg-cyan-400 font-technical text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_16px_rgba(6,182,212,0.3)] cursor-pointer active:scale-[0.99]"
            >
              <span>Confirm & Continue</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ---------------- 3. DATE OF BIRTH ---------------- */}
        {step === 'dob' && (
          <div className="space-y-5 animate-in fade-in duration-300 text-left">
            <div className="space-y-1">
              <span className="text-[10px] font-technical text-cyan-400 uppercase tracking-widest font-bold">
                Chronological Calibration
              </span>
              <h2 className="text-xl font-display font-black text-[#E3E1E9]">
                DATE OF BIRTH
              </h2>
              <p className="text-xs text-[#99907C] font-body">
                Used to compute metabolic baseline and recovery algorithms.
              </p>
            </div>

            <div className="space-y-2">
              <input
                type="date"
                value={dob}
                max={new Date().toISOString().split('T')[0]}
                onChange={e => {
                  setDob(e.target.value);
                  setDobError(null);
                }}
                aria-invalid={!!dobError}
                aria-describedby="dob-error"
                className="w-full px-4 py-3.5 rounded-2xl bg-[#0D0E13] border border-cyan-500/30 text-[#E3E1E9] placeholder-slate-600 focus:outline-none focus:border-cyan-400 font-body text-sm"
              />
              {/* Non-visual explanation: the button disable is an affordance,
                  the domain mutation re-validates regardless. */}
              {dobError && (
                <p id="dob-error" role="alert" className="text-xs font-technical text-red-400">
                  {dobError}
                </p>
              )}
            </div>

            <button
              onClick={() => {
                // Domain validation runs here AND again inside initializeUser.
                const verdict = validateBirthDate(dob);
                if (!verdict.ok) {
                  playSound.error();
                  setDobError(verdict.message);
                  return;
                }
                playSound.tap();
                setDobError(null);
                setStep('role');
              }}
              disabled={!dob.trim()}
              className="w-full py-3.5 rounded-2xl bg-[#D4AF37] text-[#3C2F00] hover:bg-cyan-400 font-technical text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_16px_rgba(6,182,212,0.3)] cursor-pointer active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-[#D4AF37]"
            >
              <span>Continue to Occupation</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ---------------- 4. ROLE / OCCUPATION ---------------- */}
        {step === 'role' && (
          <div className="space-y-4 animate-in fade-in duration-300 text-left">
            <div className="space-y-1">
              <span className="text-[10px] font-technical text-cyan-400 uppercase tracking-widest font-bold">
                Hunter Specialization
              </span>
              <h2 className="text-xl font-display font-black text-[#E3E1E9]">
                SELECT PRIMARY ROLE
              </h2>
              <p className="text-xs text-[#99907C] font-body">
                The System will adapt questionnaires and quest matrices to your exact occupation.
              </p>
            </div>

            {/* Role search filter */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#99907C] absolute left-3 top-3" />
              <input
                type="text"
                value={roleSearchQuery}
                onChange={e => setRoleSearchQuery(e.target.value)}
                placeholder="Search occupation / role..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-xs text-[#E3E1E9] placeholder-slate-600 focus:outline-none focus:border-cyan-400 font-body"
              />
            </div>

            {/* Role choices */}
            <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1 font-technical text-xs">
              {ROLE_OPTIONS.filter(r => r.toLowerCase().includes(roleSearchQuery.toLowerCase())).map(rOption => (
                <button
                  key={rOption}
                  onClick={() => {
                    playSound.tap();
                    setRole(rOption);
                    if (rOption === 'School Student' || rOption === 'College/University Student') {
                      setField('Computer Science / Academics');
                    } else if (rOption === 'Software Developer' || rOption === 'Engineer') {
                      setField('Software Engineering & Systems');
                    } else if (rOption === 'Teacher' || rOption === 'Professor/Lecturer') {
                      setField('Education & Instruction');
                    } else if (rOption === 'Athlete') {
                      setField('Athletics & Physical Conditioning');
                    } else if (rOption === 'Job Seeker') {
                      setField('Career Transition / Tech');
                    } else if (rOption === 'Freelancer') {
                      setField('Digital Services & Creative');
                    }
                  }}
                  className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                    role === rOption
                      ? 'bg-cyan-950/40 border-cyan-400 text-cyan-200'
                      : 'mat-surface border-[#292A2F] text-slate-300 hover:border-[#34343A]'
                  }`}
                >
                  <span className="truncate">{rOption}</span>
                  {role === rOption && <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0" />}
                </button>
              ))}
            </div>

            {role === 'Other' && (
              <>
                <input
                  type="text"
                  value={customRole}
                  onChange={e => setCustomRole(e.target.value)}
                  placeholder="Specify your exact role..."
                  className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-cyan-500/30 text-[#E3E1E9] placeholder-slate-600 text-xs font-body focus:outline-none focus:border-cyan-400"
                />
                <input
                  type="text"
                  value={field}
                  onChange={e => setField(e.target.value)}
                  placeholder="Field / Specialization Domain"
                  className="w-full mt-2 px-3 py-2 rounded-xl bg-[#0D0E13] border border-cyan-500/30 text-[#E3E1E9] placeholder-slate-600 text-xs font-body focus:outline-none focus:border-cyan-400"
                />
              </>
            )}

            <button
              onClick={() => {
                playSound.tap();
                setStep('routine_core');
              }}
              className="w-full py-3.5 rounded-2xl bg-[#D4AF37] text-[#3C2F00] hover:bg-cyan-400 font-technical text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_16px_rgba(6,182,212,0.3)] cursor-pointer active:scale-[0.99]"
            >
              <span>Next: Routine Protocol</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ---------------- 5. ADAPTIVE PART 1: ROUTINE SCHEDULE & PRIME HOURS ---------------- */}
        {step === 'routine_core' && (
          <div className="space-y-4 animate-in fade-in duration-300 text-left">
            <div className="space-y-1">
              <span className="text-[10px] font-technical text-cyan-400 uppercase tracking-widest font-bold">
                Routine Protocol Calibration
              </span>
              <h2 className="text-xl font-display font-black text-[#E3E1E9]">
                SCHEDULE & ENERGY
              </h2>
              <p className="text-xs text-[#99907C] font-body">
                Essential temporal boundaries for autonomous mission scheduling.
              </p>
            </div>

            <div className="space-y-3 font-technical text-xs">
              {/* Field / Specialization */}
              <div className="space-y-1">
                <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                  Field / Specialization Domain
                </label>
                <input
                  type="text"
                  value={field}
                  onChange={e => setField(e.target.value)}
                  placeholder="e.g. Full-Stack Dev, Pre-Med, Track & Field, Math Teacher"
                  className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] placeholder-slate-600 text-xs font-body focus:outline-none focus:border-cyan-400"
                />
              </div>

              {/* Wake & Sleep Times */}
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[10px] text-[#99907C] uppercase tracking-wider flex items-center gap-1 font-bold">
                    <Sunrise className="w-3 h-3 text-amber-400" /> Typical Wake
                  </label>
                  <input
                    type="time"
                    value={wakeTime}
                    onChange={e => setWakeTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-technical focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] text-[#99907C] uppercase tracking-wider flex items-center gap-1 font-bold">
                    <Moon className="w-3 h-3 text-indigo-400" /> Typical Sleep
                  </label>
                  <input
                    type="time"
                    value={sleepTime}
                    onChange={e => setSleepTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-technical focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              {/* Preferred Productive Time */}
              <div className="space-y-1.5">
                <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                  Peak Productive Window
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    'Early Morning (05:00-09:00)',
                    'Morning Prime (09:00-13:00)',
                    'Afternoon (13:00-18:00)',
                    'Night Owl (20:00-01:00)',
                  ].map(timeOpt => (
                    <button
                      key={timeOpt}
                      type="button"
                      onClick={() => {
                        playSound.tap();
                        setPreferredProductiveTime(timeOpt);
                      }}
                      className={`p-2 rounded-xl border text-[10px] text-left transition-all cursor-pointer ${
                        preferredProductiveTime === timeOpt
                          ? 'bg-cyan-950/40 border-cyan-400 text-cyan-200'
                          : 'mat-surface border-[#292A2F] text-[#99907C] hover:border-[#34343A]'
                      }`}
                    >
                      {timeOpt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Available Free Time */}
              <div className="space-y-1.5">
                <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                  Daily Discretionary Free Time
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {['1 - 2 hrs', '2 - 4 hrs', '4 - 6 hrs', '6+ hrs'].map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        playSound.tap();
                        setAvailableFreeTime(t);
                      }}
                      className={`py-1.5 px-1 rounded-xl border text-[10px] text-center transition-all cursor-pointer ${
                        availableFreeTime === t
                          ? 'bg-cyan-950/40 border-cyan-400 text-cyan-200 font-bold'
                          : 'mat-surface border-[#292A2F] text-[#99907C] hover:border-[#34343A]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                playSound.tap();
                setStep('routine_commitments');
              }}
              className="w-full py-3.5 rounded-2xl bg-[#D4AF37] text-[#3C2F00] hover:bg-cyan-400 font-technical text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_16px_rgba(6,182,212,0.3)] cursor-pointer active:scale-[0.99]"
            >
              <span>Next: Commitments & Constraints</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ---------------- 6. ADAPTIVE PART 2: COMMITMENTS & CONSTRAINTS ---------------- */}
        {step === 'routine_commitments' && (
          <div className="space-y-4 animate-in fade-in duration-300 text-left">
            <div className="space-y-1">
              <span className="text-[10px] font-technical text-cyan-400 uppercase tracking-widest font-bold">
                Routine Boundaries
              </span>
              <h2 className="text-xl font-display font-black text-[#E3E1E9]">
                COMMITMENTS & LIMITS
              </h2>
              <p className="text-xs text-[#99907C] font-body">
                Map non-negotiable blocks and operational bottlenecks.
              </p>
            </div>

            <div className="space-y-3 font-technical text-xs">
              {/* Fixed Commitments */}
              <div className="space-y-1">
                <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                  Fixed Daily Commitments
                </label>
                <input
                  type="text"
                  value={fixedCommitments}
                  onChange={e => setFixedCommitments(e.target.value)}
                  placeholder="e.g. 9am-5pm Office / Lectures / Practice"
                  className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] placeholder-slate-600 text-xs font-body focus:outline-none focus:border-cyan-400"
                />
              </div>

              {/* Important Responsibilities */}
              <div className="space-y-1">
                <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                  Primary Responsibilities
                </label>
                <input
                  type="text"
                  value={importantResponsibilities}
                  onChange={e => setImportantResponsibilities(e.target.value)}
                  placeholder="e.g. Client deliverables, Exam prep, Family care"
                  className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] placeholder-slate-600 text-xs font-body focus:outline-none focus:border-cyan-400"
                />
              </div>

              {/* Daily Constraints Multi-select */}
              <div className="space-y-1.5">
                <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                  Primary Constraints / Friction Points
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {CONSTRAINT_OPTIONS.map(c => {
                    const isSelected = selectedConstraints.includes(c);
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => handleToggleConstraint(c)}
                        className={`px-2.5 py-1 rounded-xl border text-[10px] transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-amber-950/40 border-amber-400/60 text-amber-200'
                            : 'mat-surface border-[#292A2F] text-[#99907C] hover:border-[#34343A]'
                        }`}
                      >
                        {isSelected ? '✓ ' : '+ '}
                        {c}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                playSound.tap();
                setStep('role_specific');
              }}
              className="w-full py-3.5 rounded-2xl bg-[#D4AF37] text-[#3C2F00] hover:bg-cyan-400 font-technical text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_16px_rgba(6,182,212,0.3)] cursor-pointer active:scale-[0.99]"
            >
              <span>Next: {role} Deep-Dive</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ---------------- 7. ADAPTIVE PART 3: ROLE-SPECIFIC QUESTIONS ---------------- */}
        {step === 'role_specific' && (
          <div className="space-y-4 animate-in fade-in duration-300 text-left">
            <div className="space-y-1">
              <span className="text-[10px] font-technical text-purple-400 uppercase tracking-widest font-bold">
                Adaptive Role Intelligence
              </span>
              <h2 className="text-xl font-display font-black text-[#E3E1E9] uppercase">
                {role === 'Other' && customRole ? customRole : role} CALIBRATION
              </h2>
              <p className="text-xs text-[#99907C] font-body">
                Questions dynamically customized for your domain.
              </p>
            </div>

            <div className="space-y-3 font-technical text-xs max-h-[320px] overflow-y-auto pr-1">

              {/* ---------------- STUDENT QUESTIONS ---------------- */}
              {roleCategory === 'student' && (
                <>
                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Class / Academic Year / Semester
                    </label>
                    <input
                      type="text"
                      value={classYearSemester}
                      onChange={e => setClassYearSemester(e.target.value)}
                      placeholder="e.g. 2nd Year B.Tech / Sophomore / Grade 12"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Main Subjects & Courses
                    </label>
                    <input
                      type="text"
                      value={studentSubjects}
                      onChange={e => setStudentSubjects(e.target.value)}
                      placeholder="e.g. Calculus, Physics, DSA, Chemistry"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Class Schedule Structure
                    </label>
                    <input
                      type="text"
                      value={classSchedule}
                      onChange={e => setClassSchedule(e.target.value)}
                      placeholder="e.g. Morning 8am-1pm, Afternoon lab sessions"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Difficult Subjects (Priority Reinforcement)
                    </label>
                    <input
                      type="text"
                      value={difficultSubjects}
                      onChange={e => setDifficultSubjects(e.target.value)}
                      placeholder="e.g. Organic Chemistry, Real Analysis"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Upcoming Exam Dates / Target Milestones
                    </label>
                    <input
                      type="text"
                      value={examDates}
                      onChange={e => setExamDates(e.target.value)}
                      placeholder="e.g. Semester finals in Nov, Entrance exam in May"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Academic & Study Goals
                    </label>
                    <input
                      type="text"
                      value={studyGoals}
                      onChange={e => setStudyGoals(e.target.value)}
                      placeholder="e.g. 9.0+ GPA, Pass gate exam, 3h daily deliberate practice"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </>
              )}

              {/* ---------------- DEVELOPER QUESTIONS ---------------- */}
              {roleCategory === 'developer' && (
                <>
                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Field & Primary Tech Stack
                    </label>
                    <input
                      type="text"
                      value={developerField}
                      onChange={e => setDeveloperField(e.target.value)}
                      placeholder="e.g. Full-Stack (TS/React/Node), Backend (Go/C++), AI/ML"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Work & Study Status
                    </label>
                    <input
                      type="text"
                      value={workStudyStatus}
                      onChange={e => setWorkStudyStatus(e.target.value)}
                      placeholder="e.g. Full-time SWE, Indie Developer, CS Student"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                        Work Mode
                      </label>
                      <select
                        value={workMode}
                        onChange={e => setWorkMode(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                      >
                        <option value="Remote">Remote</option>
                        <option value="Hybrid">Hybrid</option>
                        <option value="In-Office">In-Office</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                        Daily Commute
                      </label>
                      <input
                        type="text"
                        value={commuteTime}
                        onChange={e => setCommuteTime(e.target.value)}
                        placeholder="e.g. 0m (Remote), 35m"
                        className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Working Hours
                    </label>
                    <input
                      type="text"
                      value={workingHours}
                      onChange={e => setWorkingHours(e.target.value)}
                      placeholder="e.g. 9:00 AM - 5:30 PM"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Core Skills to Master
                    </label>
                    <input
                      type="text"
                      value={skillsToImprove}
                      onChange={e => setSkillsToImprove(e.target.value)}
                      placeholder="e.g. Distributed Systems, Rust, LeetCode Medium/Hard"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Career Goals
                    </label>
                    <input
                      type="text"
                      value={careerGoals}
                      onChange={e => setCareerGoals(e.target.value)}
                      placeholder="e.g. Promotion to Staff Engineer, Launch Micro-SaaS"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </>
              )}

              {/* ---------------- TEACHER QUESTIONS ---------------- */}
              {roleCategory === 'teacher' && (
                <>
                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Subjects & Grade Levels Taught
                    </label>
                    <input
                      type="text"
                      value={teacherSubjects}
                      onChange={e => setTeacherSubjects(e.target.value)}
                      placeholder="e.g. High School Mathematics, Physics"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Teaching & Working Hours
                    </label>
                    <input
                      type="text"
                      value={teacherWorkingHours}
                      onChange={e => setTeacherWorkingHours(e.target.value)}
                      placeholder="e.g. 7:30 AM - 3:30 PM"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Daily Class Preparation Time
                    </label>
                    <input
                      type="text"
                      value={classPrepTime}
                      onChange={e => setClassPrepTime(e.target.value)}
                      placeholder="e.g. 1 hour daily"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Grading & Evaluation Workload
                    </label>
                    <input
                      type="text"
                      value={gradingWorkload}
                      onChange={e => setGradingWorkload(e.target.value)}
                      placeholder="e.g. Moderate (5h/week), Heavy during exam periods"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Professional & Pedagogical Goals
                    </label>
                    <input
                      type="text"
                      value={teacherProfessionalGoals}
                      onChange={e => setTeacherProfessionalGoals(e.target.value)}
                      placeholder="e.g. Complete national certification, author course handbook"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </>
              )}

              {/* ---------------- ATHLETE QUESTIONS ---------------- */}
              {roleCategory === 'athlete' && (
                <>
                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Sport / Primary Discipline
                    </label>
                    <input
                      type="text"
                      value={athleteSport}
                      onChange={e => setAthleteSport(e.target.value)}
                      placeholder="e.g. Calisthenics, Track & Field, Powerlifting, MMA"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Training Schedule & Daily Window
                    </label>
                    <input
                      type="text"
                      value={trainingSchedule}
                      onChange={e => setTrainingSchedule(e.target.value)}
                      placeholder="e.g. 06:00 - 08:00 AM & 17:30 - 19:00 PM"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Training Frequency
                    </label>
                    <input
                      type="text"
                      value={trainingFrequency}
                      onChange={e => setTrainingFrequency(e.target.value)}
                      placeholder="e.g. 5-6 days per week"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Competition & Physical Performance Goals
                    </label>
                    <input
                      type="text"
                      value={competitionGoals}
                      onChange={e => setCompetitionGoals(e.target.value)}
                      placeholder="e.g. Qualify for nationals, hit 100kg snatch"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Recovery & Nutrition Protocols
                    </label>
                    <input
                      type="text"
                      value={recoveryRequirements}
                      onChange={e => setRecoveryRequirements(e.target.value)}
                      placeholder="e.g. 8h sleep, cold plunge, 160g protein, mobility flow"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </>
              )}

              {/* ---------------- JOB SEEKER QUESTIONS ---------------- */}
              {roleCategory === 'job_seeker' && (
                <>
                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Target Job Title & Industry
                    </label>
                    <input
                      type="text"
                      value={targetJob}
                      onChange={e => setTargetJob(e.target.value)}
                      placeholder="e.g. Frontend Engineer in FinTech, Product Manager"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Key Skills to Develop / Polish
                    </label>
                    <input
                      type="text"
                      value={jobSeekerSkills}
                      onChange={e => setJobSeekerSkills(e.target.value)}
                      placeholder="e.g. System Design, Live Coding, Portfolio Cases"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Weekly Application Targets
                    </label>
                    <input
                      type="text"
                      value={applicationGoals}
                      onChange={e => setApplicationGoals(e.target.value)}
                      placeholder="e.g. 5-10 tailored applications per week"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Interview & Mock Preparation Strategy
                    </label>
                    <input
                      type="text"
                      value={interviewPrep}
                      onChange={e => setInterviewPrep(e.target.value)}
                      placeholder="e.g. Daily LeetCode + 2 behavioral mock sessions/week"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Certification / Project Goals
                    </label>
                    <input
                      type="text"
                      value={certificationStudyGoals}
                      onChange={e => setCertificationStudyGoals(e.target.value)}
                      placeholder="e.g. AWS Cloud Practitioner, Launch live project MVP"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </>
              )}

              {/* ---------------- FREELANCER QUESTIONS ---------------- */}
              {roleCategory === 'freelancer' && (
                <>
                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Type of Freelance / Independent Work
                    </label>
                    <input
                      type="text"
                      value={freelancerWorkType}
                      onChange={e => setFreelancerWorkType(e.target.value)}
                      placeholder="e.g. UI/UX Design, Full-Stack Dev, Copywriting"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Current Client Workload & Capacity
                    </label>
                    <input
                      type="text"
                      value={clientWorkload}
                      onChange={e => setClientWorkload(e.target.value)}
                      placeholder="e.g. 2-3 active clients, 75% capacity"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Upcoming Deadlines & Milestones
                    </label>
                    <input
                      type="text"
                      value={deadlines}
                      onChange={e => setDeadlines(e.target.value)}
                      placeholder="e.g. Client release on Oct 25, Weekly sprint reviews"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Preferred Working Hours Structure
                    </label>
                    <input
                      type="text"
                      value={freelancerHours}
                      onChange={e => setFreelancerHours(e.target.value)}
                      placeholder="e.g. 9am-1pm Deep Sprint, 3pm-6pm Client Calls"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Deep-Work & Focus Time Preference
                    </label>
                    <input
                      type="text"
                      value={deepWorkPreference}
                      onChange={e => setDeepWorkPreference(e.target.value)}
                      placeholder="e.g. Uninterrupted 2h blocks in early morning"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </>
              )}

              {/* ---------------- OTHER / CUSTOM QUESTIONS ---------------- */}
              {roleCategory === 'other' && (
                <>
                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Primary Domain & Focus Area
                    </label>
                    <input
                      type="text"
                      value={customFocusArea}
                      onChange={e => setCustomFocusArea(e.target.value)}
                      placeholder="e.g. Healthcare Leadership, Operations, Research"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Key Responsibilities & Deliverables
                    </label>
                    <input
                      type="text"
                      value={customKeyObjectives}
                      onChange={e => setCustomKeyObjectives(e.target.value)}
                      placeholder="e.g. Patient care, team management, daily operations"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                      Primary Skills / Habits to Build
                    </label>
                    <input
                      type="text"
                      value={customSkillsToBuild}
                      onChange={e => setCustomSkillsToBuild(e.target.value)}
                      placeholder="e.g. Time management, stress resilience, physical strength"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </>
              )}

            </div>

            <button
              onClick={() => {
                playSound.tap();
                setStep('goals_habits');
              }}
              className="w-full py-3.5 rounded-2xl bg-[#D4AF37] text-[#3C2F00] hover:bg-cyan-400 font-technical text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_16px_rgba(6,182,212,0.3)] cursor-pointer active:scale-[0.99]"
            >
              <span>Next: Goals & Habits Protocol</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ---------------- 8. GOALS, HABITS & EXPERIENCE ---------------- */}
        {step === 'goals_habits' && (
          <div className="space-y-4 animate-in fade-in duration-300 text-left">
            <div className="space-y-1">
              <span className="text-[10px] font-technical text-cyan-400 uppercase tracking-widest font-bold">
                System Directive Alignment
              </span>
              <h2 className="text-xl font-display font-black text-[#E3E1E9]">
                GOALS & HABITS
              </h2>
              <p className="text-xs text-[#99907C] font-body">
                Configure your core objectives and daily routine tracks.
              </p>
            </div>

            <div className="space-y-3 font-technical text-xs max-h-[320px] overflow-y-auto pr-1">
              {/* Main Goals */}
              <div className="space-y-1.5">
                <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                  Target System Objectives (Multi-select)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {GOAL_OPTIONS.map(g => {
                    const isSelected = selectedGoals.includes(g);
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => handleToggleGoal(g)}
                        className={`px-2.5 py-1 rounded-xl border text-[10px] transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-cyan-950/40 border-cyan-400 text-cyan-200'
                            : 'mat-surface border-[#292A2F] text-[#99907C] hover:border-[#34343A]'
                        }`}
                      >
                        {isSelected ? '✓ ' : '+ '}
                        {g}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Current Daily Habits */}
              <div className="space-y-1.5">
                <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                  Daily Habit Tracks to Reinforce
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {HABIT_OPTIONS.map(h => {
                    const isSelected = selectedHabits.includes(h);
                    return (
                      <button
                        key={h}
                        type="button"
                        onClick={() => handleToggleHabit(h)}
                        className={`px-2.5 py-1 rounded-xl border text-[10px] transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-950/40 border-emerald-400 text-emerald-200'
                            : 'mat-surface border-[#292A2F] text-[#99907C] hover:border-[#34343A]'
                        }`}
                      >
                        {isSelected ? '✓ ' : '+ '}
                        {h}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Experience Level */}
              <div className="space-y-1.5">
                <label className="text-[10px] text-[#99907C] uppercase tracking-wider block font-bold">
                  Starting Experience Matrix
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['Beginner', 'Intermediate', 'Advanced'] as ExperienceLevel[]).map(lvl => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => {
                        playSound.tap();
                        setExperienceLevel(lvl);
                      }}
                      className={`py-2 rounded-xl border text-[10px] text-center transition-all cursor-pointer ${
                        experienceLevel === lvl
                          ? 'bg-cyan-950/40 border-cyan-400 text-cyan-200 font-bold shadow-[0_0_10px_rgba(6,182,212,0.2)]'
                          : 'mat-surface border-[#292A2F] text-[#99907C] hover:border-[#34343A]'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              onClick={handleFinalSubmit}
              className="w-full py-3.5 rounded-2xl bg-[#D4AF37] text-[#3C2F00] hover:bg-cyan-400 font-technical text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(6,182,212,0.4)] cursor-pointer active:scale-[0.99]"
            >
              <Zap className="w-4 h-4 fill-slate-950" />
              <span>Finalize Awakening Calibration</span>
            </button>
          </div>
        )}

        {/* ---------------- 9. SYSTEM CALIBRATING ANIMATION ---------------- */}
        {step === 'calibrating' && (
          <div className="space-y-5 text-center animate-in fade-in duration-300">
            <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-2 border-cyan-500/20 border-t-cyan-400 animate-spin" />
              <Shield className="w-8 h-8 text-cyan-400 animate-pulse" />
            </div>

            <div className="space-y-1">
              <span className="text-[10px] font-technical text-cyan-400 uppercase tracking-widest block font-bold animate-pulse">
                System Synthesis Active
              </span>
              <h2 className="text-xl font-display font-black text-[#E3E1E9]">
                SYNCHRONIZING HUNTER CORE
              </h2>
              <p className="text-xs text-[#99907C] font-body">
                Calibrating adaptive quest matrices, daily routine parameters, and E-Rank Hunter HUD...
              </p>
            </div>
          </div>
        )}

        {/* ---------------- 10. READY / AWAKENED COMPLETE ---------------- */}
        {(step === 'ready' || step === 'restoredReady') && (
          <div className="flex flex-col gap-3 text-center animate-sys-fade">
            {/* Portal: awakened form inside a gold hex frame */}
            <div className="relative w-28 h-36 mx-auto p-[1.5px] bg-[#D4AF37]/60 hex-clip shadow-[0_0_24px_rgba(212,175,55,0.3)]">
              <div className="w-full h-full hex-clip overflow-hidden">
                <img
                  src={imgLevel1}
                  alt="Awakened Form"
                  className="w-full h-full object-cover object-top"
                />
              </div>
            </div>
            <span className="sys-tag sys-tag-primary -mt-1">E-Rank Awakened</span>

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F2CA50]/10 border border-[#4D4635] text-[#F2CA50] text-[10px] font-technical uppercase font-bold">
                <Check className="w-3 h-3" />
                <span>Hunter Registered: {name.trim() || 'Hunter'}</span>
              </div>
              <h2 className="font-display text-2xl tracking-[0.15em] text-[#F2CA50]">THE SYSTEM</h2>
              <p className="text-[13px] text-[#D0C5AF] font-body max-w-xs mx-auto leading-relaxed">
                You have been chosen, Hunter {name.trim() || 'Hunter'}. Your life has been converted into the{' '}
                <strong className="text-[#F2CA50]">Trials of Ascension</strong>.
              </p>
            </div>

            {/* Profile digest — holographic system window */}
            <div className="relative bg-[#1E1F25]/90 backdrop-blur-md rounded-xl p-4 shadow-lg overflow-hidden text-left text-xs font-technical space-y-2">
              <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-[#F2CA50] to-transparent opacity-80" />

              <div className="flex items-center justify-between pb-2 mb-2 bg-[#292A2F]/40 -mx-4 -mt-4 px-4 pt-2.5 border-b border-[#292A2F]">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-[#F2CA50]" />
                  <span className="sys-tag sys-tag-primary font-semibold">Calibration Digest</span>
                </div>
                <span className="sys-tag">LV. 01</span>
              </div>

              <div className="flex items-center justify-between border-b border-[#292A2F] pb-1.5">
                <span className="text-[#99907C]">ROLE:</span>
                <span className="text-[#E3E1E9] font-bold">{role === 'Other' && customRole ? customRole : role}</span>
              </div>
              <div className="flex items-center justify-between border-b border-[#292A2F] pb-1.5">
                <span className="text-[#99907C]">FIELD / DOMAIN:</span>
                <span className="text-[#E3C46B] font-bold truncate max-w-[180px]">{field}</span>
              </div>
              <div className="flex items-center justify-between border-b border-[#292A2F] pb-1.5">
                <span className="text-[#99907C]">ACTIVE SCHEDULE:</span>
                <span className="text-[#93D7FF] font-bold">
                  {wakeTime} - {sleepTime}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#99907C]">INITIAL RANK:</span>
                <span className="text-[#F2CA50] font-bold">E-Rank (Level 1 · 0 XP)</span>
              </div>

              {/* Three-cell trial status readout */}
              <div className="grid grid-cols-3 gap-1 pt-1">
                <div className="bg-[#0D0E13]/70 rounded p-2 text-center">
                  <span className="block sys-tag">Initial Class</span>
                  <span className="block font-technical text-[16px] text-[#E3C46B] mt-0.5">Sovereign</span>
                </div>
                <div className="bg-[#0D0E13]/70 rounded p-2 text-center">
                  <span className="block sys-tag">Potential</span>
                  <span className="block font-technical text-[16px] text-[#F2CA50] mt-0.5">Infinite</span>
                </div>
                <div className="bg-[#0D0E13]/70 rounded p-2 text-center">
                  <span className="block sys-tag">Trial Status</span>
                  <span className="block font-technical text-[16px] text-[#93D7FF] mt-0.5">Pending</span>
                </div>
              </div>
            </div>

            {/* Primary Awakening button with shimmer sweep */}
            <button
              onClick={handleEnterHome}
              className="group relative w-full overflow-hidden bg-[#D4AF37] text-[#3C2F00] py-4 rounded-xl font-display text-base tracking-[0.14em] uppercase transition-all duration-300 shadow-xl active:scale-[0.98] flex items-center justify-center gap-3 cursor-pointer"
            >
              <Sparkles className="w-5 h-5 transition-transform group-hover:scale-125" />
              <span>Enter The System</span>
              <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
            </button>

            <div className="flex flex-col items-center gap-1.5 text-center pt-1">
              <p className="text-[13px] text-[#E3C46B] font-medium tracking-wide">
                “Level up in real life. No mercy. No excuses.”
              </p>
              <div className="flex items-center justify-center gap-1 sys-tag mt-1">
                <span>[SERVER: MONARCH-01]</span>
                <span className="text-[#F2CA50]">•</span>
                <span className="text-[#93D7FF]">[SYNC RATE: 100%]</span>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
