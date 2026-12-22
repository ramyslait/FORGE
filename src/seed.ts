import type {Equipment,Exercise,ExerciseMachineBinding,HistoricalWeightNote} from './model';

export interface InventorySeed {
 equipment:Equipment[];
 exercises:Exercise[];
 bindings:ExerciseMachineBinding[];
 historicalNotes:HistoricalWeightNote[];
}
export const emptyInventory:InventorySeed={equipment:[],exercises:[],bindings:[],historicalNotes:[]};

export const variants = {
 'leg-curl':['Seated','Lying','Standing','Single-leg'],
 'leg-press':['45°','Horizontal','Vertical','Single-leg'],
 pulldown:['Wide','Close','Neutral','Reverse','Single-arm'],
 row:['Wide','Close','Neutral'],
 'chest-press':['Flat','Incline','Decline','Converging','Plate-loaded','Selectorized'],
 'shoulder-press':['Plate-loaded','Selectorized'],
 'pec-deck':['Flat','Incline','Rear-delt'],
 calf:['Standing','Seated','Donkey','Leg-press'],
 preacher:['Machine','Barbell','Dumbbell','Cable'],
 triceps:['Cable-rope','Cable-bar','Dumbbell','EZ','Machine']
};
export const variantOptions=(family:keyof typeof variants)=>variants[family].map(label=>({key:label.toLowerCase(),label}));
