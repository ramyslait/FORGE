export const muscles = ['upperChest','middleChest','lowerChest','lats','upperBack','middleBack','lowerBack','frontDelts','lateralDelts','rearDelts','biceps','brachialis','triceps','forearms','quads','hamstrings','glutes','adductors','abductors','calves','abs','obliques','otherCore'] as const;
export type MuscleRegion = typeof muscles[number];
export const muscleLabel = (muscle: MuscleRegion) => muscle.replace(/([A-Z])/g,' $1').replace(/^./,letter=>letter.toUpperCase());
export type Unit = 'kg'|'lb';
export type RecordingMode = 'per-side'|'total';
export type Experience = 'beginner'|'intermediate'|'advanced';
export type Window = 'calendar-week'|'trailing-7d';
export type Priority = 'low'|'normal'|'high';
export interface Profile {
 id:string;username:string;birthday:string;heightCm:number;weightKg:number;goal:'bulk'|'maintain'|'cut';experience:Experience;
 availabilityMode:'fixed'|'variable'|'mixed';fixedWeekdays?:number[];daysPerWeek:number;musclePriorities:Record<MuscleRegion,Priority>;
 cycleRest?:number[];maxMinutes?:number;priorityOrder?:MuscleRegion[];indirectWeight?:number;preferredBindings?:string[];
 recovery?:{date:string;fatigue:boolean;sore:MuscleRegion[]};
 createdAt:string;updatedAt:string;
}
export interface InjuryRecord {id:string;area:string;muscleOrJoint:string;date:string;status:'historical'|'current'|'medical-restriction';discomfortMovements:string[];avoidExercises:string[];notes:string}
export interface Equipment {id:string;name:string;catalogFamilyId?:string;manufacturer?:string;category:string;primaryMuscle:MuscleRegion;secondaryMuscles:MuscleRegion[];movementPattern:string;resistanceMechanism:string;weightIncrement:number;maxResistance?:number;unit:Unit;recordingMode:RecordingMode;configuration:'unilateral'|'bilateral';notes:string;photoBlob?:Blob;isBuiltin:boolean}
export interface Exercise {id:string;name:string;primaryMuscles:MuscleRegion[];secondaryMuscles:{muscle:MuscleRegion;coefficient:number}[];movementPattern:string;equipmentType:string;instructions:string;suggestedRepRange:[number,number];measure?:'seconds';suggestedRestSec:number;limitations:string[];difficulty:Experience;variants?:{key:string;label:string}[];isBuiltin:boolean}
export interface ExerciseMachineBinding {id:string;exerciseId:string;equipmentId:string;bindingName:string;variantKey?:string;location?:string;configurationConfirmed:boolean;unit:Unit;recordingMode:RecordingMode;weightIncrement:number;notes:string}
export interface HistoricalWeightNote {id:string;exerciseId:string;bindingId?:string;unit:Unit;min:number;max:number;source:'imported'|'manual';confidence:'range-only'|'exact';recordedAt?:string}
export type Split=import('./splits').BuiltInSplit|'Custom';
export interface Program {id:string;version:number;split:Split;sessions:SessionTemplate[];approvalState:'approved'|'archived'|'draft';createdAt:string;notes:string}
export interface SessionTemplate {id:string;focus?:string;rotationSlot?:number;weekday?:number;restAfter?:number;manualOrder?:boolean;exercises:{exerciseId:string;bindingId?:string;sets:number;repRange:[number,number];restSec:number;order:number}[]}
export interface WorkoutSession {id:string;programId:string;templateId?:string;startedAt:string;endedAt?:string;status:'active'|'completed'|'abandoned';notes:string}
export interface SetRecord {id:string;sessionId:string;exerciseId:string;bindingId:string;weightMagnitude:number;unit:Unit;recordingMode:RecordingMode;reps:number;rir:number;setType:'warmup'|'working'|'drop'|'failure';completed:boolean;discomfort?:{area:string;type:string;notes:string};notes:string;timestamp:string}
export interface VolumeTarget {id:string;muscle:MuscleRegion;window:Window;targetSets:number;computedFrom:string;approvedBy?:string;createdAt:string}
export interface ProgramProposal {id:string;type:string;diff:Record<string,unknown>;reason:string;evidence:string[];state:'pending'|'accepted'|'rejected'|'modified';createdAt:string;resolvedAt?:string;suppressionUntil?:string}
export interface ProgressPhoto {id:string;date:string;category:'front'|'side'|'back';blob:Blob;width:number;height:number;notes:string}
export interface Settings {id:string;theme:'dark'|'light'|'system';lastBackupAt?:string;units:Unit;haptics:boolean;sound:boolean}
export interface BodyweightEntry {id:string;date:string;weightKg:number}
export interface TrainingPreference {id:string;includeFailure:boolean}
export type Reason = {code:string;reason:string};
export const id = () => crypto.randomUUID();
export const now = () => new Date().toISOString();
export const windowFor = (profile:Profile):Window => profile.availabilityMode==='variable'?'trailing-7d':'calendar-week';
