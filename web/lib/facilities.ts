export type FacilityKey = 'bfit' | 'wooden';
const providerKey = '73829a91-48cb-4b7b-bd0b-8cf4134c04cd'; // Public identifier embedded on UCLA's own pages.
export const FACILITIES = {
 bfit: {id:803, name:'BFit', fullName:'Bruin Fitness Center', place:'THE HILL', page:'https://recreation.ucla.edu/facilities/bfit', areas:{4006:'Cardio',4008:'Stretching',4009:'Free weights & squat racks',4010:'Cable & Synergy machines',4011:'Weight machines'}, cardioIds:[4006,4008], strengthIds:[4009,4010,4011]},
 wooden: {id:802, name:'Wooden', fullName:'John Wooden Center', place:'CENTRAL CAMPUS', page:'https://recreation.ucla.edu/facilities/jwc', areas:{3899:'Collins Court',3900:'Pardee Gym',3901:'Cardio',3902:'Novice circuit',3903:'Free weights',3904:'Functional training',4339:'Advanced circuit',11119:'The Pit'}, cardioIds:[3901], strengthIds:[3902,3903,3904,4339,11119]},
} as const;
export function facilityWidget(key:FacilityKey){return `https://www.connect2mycloud.com/Widgets/Data/locationCount?facility=${FACILITIES[key].id}&key=${providerKey}&type=bar`;}
export function facilityKey(value:string|null):FacilityKey|null{return value===null||value==='bfit'?'bfit':value==='wooden'?'wooden':null;}
