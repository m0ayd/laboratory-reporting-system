// Pre-defined templates for Laboratory Reporting System
// Individual test templates matching the exact price list names

// Routine tests
import routineTemplate from './routine.json';
import urineAnalysisTemplate from './urine-analysis.json';
import stoolAnalysisTemplate from './stool-analysis.json';
import stoolReducingSubstanceTemplate from './stool-reducing-substance.json';

// Hematology
import cbcWbcTemplate from './cbc-wbc.json';
import cbcRbcTemplate from './cbc-rbc.json';
import cbcPltTemplate from './cbc-plt.json';
import esrTemplate from './esr.json';
import pbpTemplate from './pbp.json';
import reticsCountTemplate from './retics-count.json';
import sicklingTestTemplate from './sickling-test.json';
import ictMalariaTemplate from './ict-malaria.json';

// Clinical Chemistry
import rbgTemplate from './rbg.json';
import bUreaTemplate from './b-urea.json';
import sCreatinineTemplate from './s-creatinine.json';
import sUricAcidTemplate from './s-uric-acid.json';
import sCalciumTemplate from './s-calcium.json';
import phosphorusTemplate from './phosphorus.json';
import kNaTemplate from './k-na.json';
import rftETemplate from './rft-e.json';
import lftETemplate from './lft-e.json';
import lipidProfileTemplate from './lipid-profile.json';
import hba1cTemplate from './hba1c.json';
import otherChemistryTemplate from './other-chemistry.json';
import troponinTemplate from './troponin.json';
import dDimerTemplate from './d-dimer.json';

// Serology
import serumHcgTemplate from './serum-hcg.json';
import fobTemplate from './fob.json';
import torchTemplate from './torch.json';
import crpQTemplate from './crp-q.json';
import asoTemplate from './aso.json';
import rhFactorTemplate from './rh-factor.json';

// ICT / Virology tests
import ictHbvTemplate from './ict-hbv.json';
import ictHcvTemplate from './ict-hcv.json';
import ictHivTemplate from './ict-hiv.json';
import ictHavTemplate from './ict-hav.json';
import ictSyphilisTemplate from './ict-syphilis.json';
import ictHpyloriSerumTemplate from './ict-hpylori-serum.json';
import ictHpyloriStoolTemplate from './ict-hpylori-stool.json';

// Hormones
import tshTemplate from './tsh.json';
import tt3Template from './tt3.json';
import tt4Template from './tt4.json';
import ft3Template from './ft3.json';
import ft4Template from './ft4.json';
import fshTemplate from './fsh.json';
import lhTemplate from './lh.json';
import prlTemplate from './prl.json';
import bhcgQuantitativeTemplate from './bhcg-quantitative.json';
import testosteroneTemplate from './testosterone.json';
import psaTemplate from './psa.json';
import fpsaTemplate from './fpsa.json';
import amhTemplate from './amh.json';

// Vitamins
import vitDTemplate from './vit-d.json';
import b12Template from './b12.json';

// Tumor markers
import ca125Template from './ca-125.json';
import ca199Template from './ca19-9.json';

// Microbiology
import cultureTemplate from './culture.json';
import dengueVirusTemplate from './dengue-virus.json';
import typhoidTemplate from './typhoid.json';
import brucellaTemplate from './brucella.json';

// Coagulation
import inrTemplate from './inr.json';
import pttTemplate from './ptt.json';
import clottingBleedingTimeTemplate from './clotting-bleeding-time.json';

// Other
import semenAnalysisTemplate from './semen-analysis.json';
import digitalPregnancyTemplate from './digital-pregnancy.json';

import type { TestTemplate } from '../../src/types';

export const predefinedTemplates: TestTemplate[] = [
  // Routine tests
  routineTemplate as TestTemplate,
  urineAnalysisTemplate as TestTemplate,
  stoolAnalysisTemplate as TestTemplate,
  stoolReducingSubstanceTemplate as TestTemplate,
  
  // Hematology
  cbcWbcTemplate as TestTemplate,
  cbcRbcTemplate as TestTemplate,
  cbcPltTemplate as TestTemplate,
  esrTemplate as TestTemplate,
  pbpTemplate as TestTemplate,
  reticsCountTemplate as TestTemplate,
  sicklingTestTemplate as TestTemplate,
  ictMalariaTemplate as TestTemplate,
  
  // Clinical Chemistry
  rbgTemplate as TestTemplate,
  bUreaTemplate as TestTemplate,
  sCreatinineTemplate as TestTemplate,
  sUricAcidTemplate as TestTemplate,
  sCalciumTemplate as TestTemplate,
  phosphorusTemplate as TestTemplate,
  kNaTemplate as TestTemplate,
  rftETemplate as TestTemplate,
  lftETemplate as TestTemplate,
  lipidProfileTemplate as TestTemplate,
  hba1cTemplate as TestTemplate,
  otherChemistryTemplate as TestTemplate,
  troponinTemplate as TestTemplate,
  dDimerTemplate as TestTemplate,
  
  // Serology
  serumHcgTemplate as TestTemplate,
  fobTemplate as TestTemplate,
  torchTemplate as TestTemplate,
  crpQTemplate as TestTemplate,
  asoTemplate as TestTemplate,
  rhFactorTemplate as TestTemplate,
  
  // ICT / Virology tests
  ictHbvTemplate as TestTemplate,
  ictHcvTemplate as TestTemplate,
  ictHivTemplate as TestTemplate,
  ictHavTemplate as TestTemplate,
  ictSyphilisTemplate as TestTemplate,
  ictHpyloriSerumTemplate as TestTemplate,
  ictHpyloriStoolTemplate as TestTemplate,
  
  // Hormones
  tshTemplate as TestTemplate,
  tt3Template as TestTemplate,
  tt4Template as TestTemplate,
  ft3Template as TestTemplate,
  ft4Template as TestTemplate,
  fshTemplate as TestTemplate,
  lhTemplate as TestTemplate,
  prlTemplate as TestTemplate,
  bhcgQuantitativeTemplate as TestTemplate,
  testosteroneTemplate as TestTemplate,
  psaTemplate as TestTemplate,
  fpsaTemplate as TestTemplate,
  amhTemplate as TestTemplate,
  
  // Vitamins
  vitDTemplate as TestTemplate,
  b12Template as TestTemplate,
  
  // Tumor markers
  ca125Template as TestTemplate,
  ca199Template as TestTemplate,
  
  // Microbiology
  cultureTemplate as TestTemplate,
  dengueVirusTemplate as TestTemplate,
  typhoidTemplate as TestTemplate,
  brucellaTemplate as TestTemplate,
  
  // Coagulation
  inrTemplate as TestTemplate,
  pttTemplate as TestTemplate,
  clottingBleedingTimeTemplate as TestTemplate,
  
  // Other
  semenAnalysisTemplate as TestTemplate,
  digitalPregnancyTemplate as TestTemplate,
];

export default predefinedTemplates;
