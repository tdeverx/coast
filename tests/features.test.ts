import {test,expect} from 'bun:test';
import {defaultConfig,parseConfig} from '../src/lib/server/config';
import {everyoneGets,everyoneSettings,featureValues,resolveFeatures,administratorFeatures} from '../src/lib/features';
import {categoryEnabled,mediumOptions} from '../src/lib/experimental';
test('normal defaults preserve behavior and experiments retain independent admission',()=>{
 const values=featureValues(defaultConfig);
 for(const key of administratorFeatures)expect(values[key]).toBe(key !== 'cardLayouts');
 for(const key of ['music','game','book','comic','parties','sharing'] as const)expect(values[key]).toBe(false);
 for(const key of ['planning','cardTasteScores'] as const)expect(values[key]).toBe(true);
 expect(values.requests).toBe(true);
});
test('media card layouts are an opt-in policy with a personal opt-out',()=>{
 expect(resolveFeatures(defaultConfig,{cardLayouts:true}).cardLayouts.reason).toBe('administrator');
 const enabled={...defaultConfig,features:{cardLayouts:true}};
 expect(featureValues(enabled).cardLayouts).toBe(true);
 expect(resolveFeatures(enabled,{cardLayouts:false}).cardLayouts.reason).toBe('personal');
});
test('installation policy wins, opt-outs are remembered and dependent features cannot bypass it',()=>{
 const config={...defaultConfig,experimentalMusic:true,experimentalParties:true,allowPlaybackSharing:true};
 expect(resolveFeatures(config,{music:false}).music.reason).toBe('personal');
 expect(resolveFeatures({...config,features:{social:false}},{social:true}).social.reason).toBe('administrator');
 const values=featureValues(config,{social:false,playback:false});
 expect(values.parties).toBe(false);expect(values.presence).toBe(false);expect(values.sharing).toBe(false);
 expect(values.screen).toBe(true);expect(values.reader).toBe(true);
 expect(featureValues({...config,features:{social:false}},{music:false}).music).toBe(false);
 expect(featureValues(config,{music:false}).music).toBe(false);
});
test('all media may be disabled without manufacturing a fallback medium',()=>{
 const config={...defaultConfig,experimentalMusic:true,experimentalGaming:true,experimentalBooks:true,experimentalComics:true};
 const features=featureValues(config,{screen:false,music:false,game:false,book:false,comic:false});
 expect(mediumOptions({...config,features})).toEqual([]);
 for(const category of ['screen','music','game','book','comic','reading'])expect(categoryEnabled({...config,features},category)).toBe(false);
});
test('several switches for everyone at once each reach their own setting',()=>{
 const off={screen:false,social:false,reader:false,planning:false,cardTasteScores:false};
 expect(everyoneSettings(off)).toEqual({features:{screen:false,social:false,reader:false},experimentalPlanning:false,experimentalCardTasteScores:false});
 const gets=everyoneGets({...defaultConfig,...everyoneSettings(off)});
 expect(gets).toMatchObject({...off,playback:true,presence:true,personalisation:true,api:true});
});
test('settings from before titles had an answer of their own leave admins what they had',()=>{
 const before={people:'view',requests:'change',automations:'change',services:'hidden',server:'view'};
 expect(parseConfig({adminAreas:before}).adminAreas).toEqual({...before,titles:'change'} as never);
 expect(parseConfig({adminAreas:{...before,titles:'hidden'}}).adminAreas.titles).toBe('hidden');
 expect(()=>parseConfig({adminAreas:{...before,people:undefined}})).toThrow();
});
