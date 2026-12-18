#!/usr/bin/env node
/**
 * beatSlices.test.js — the six per-journalist beat slices (pipeline.68 Task 4)
 * against a synthetic beat dump. Each builder reads only its tabs, names only
 * people the record names, and throws (never falls back) on a missing or stale dump.
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const transit = require('./buildTransitSlice');
const health = require('./buildHealthSlice');
const schools = require('./buildSchoolsSlice');
const environment = require('./buildEnvironmentSlice');
const faith = require('./buildFaithSlice');
const safety = require('./buildSafetySlice');
const arts = require('./buildArtsSlice');
const lifestyle = require('./buildLifestyleSlice');
const neighborhood = require('./buildNeighborhoodSlice');
const trends = require('./buildTrendsSlice');
const v2 = require('./livedExperiencePacketV2');
const K = require('./beatSliceKit');

const CYCLE = 103;
// p133: what a reader of the census is handed never explains the method (the census's tracked / other-resident split).
const METHOD_WORDS = /\btracked\b|\bfollowed\b|other residents?\b|\bsample\b/i;
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'godworld-beat-slices-'));

function writeJsonl(file, rows) {
  fs.writeFileSync(file, rows.map(row => JSON.stringify(row)).join('\n') + '\n');
}

function writeDump(dir, cycle) {
  fs.mkdirSync(dir, { recursive: true });
  const tabs = {
    Transit_Metrics: [
      { Cycle: String(cycle - 1), Station: 'Test Central', RidershipVolume: '1000', OnTimePerformance: '0.80', TrafficIndex: '', Corridor: '', Notes: 'light' },
      { Cycle: String(cycle - 1), Station: 'Test North', RidershipVolume: '500', OnTimePerformance: '0.90', TrafficIndex: '', Corridor: '', Notes: '' },
      { Cycle: String(cycle), Station: 'Test Central', RidershipVolume: '1600', OnTimePerformance: '0.75', TrafficIndex: '', Corridor: 'Test Corridor', Notes: 'above-average ridership' },
      { Cycle: String(cycle), Station: 'Test North', RidershipVolume: '450', OnTimePerformance: '0.92', TrafficIndex: '', Corridor: '', Notes: '', Factors: 'game day: Test Park; storm front' },
      // Corridor rows carry no Station — they used to collide under '' in the
      // prev-cycle lookup; these two must produce DISTINCT deltas.
      { Cycle: String(cycle - 1), Station: '', RidershipVolume: '', OnTimePerformance: '', TrafficIndex: '50', Corridor: 'Test Freeway', Notes: 'moderate delays' },
      { Cycle: String(cycle - 1), Station: '', RidershipVolume: '', OnTimePerformance: '', TrafficIndex: '40', Corridor: 'Test Avenue', Notes: 'light traffic' },
      { Cycle: String(cycle), Station: '', RidershipVolume: '', OnTimePerformance: '', TrafficIndex: '65', Corridor: 'Test Freeway', Notes: 'heavy congestion; weather-related slowdowns' },
      { Cycle: String(cycle), Station: '', RidershipVolume: '', OnTimePerformance: '', TrafficIndex: '38', Corridor: 'Test Avenue', Notes: 'light traffic' }
    ],
    Crime_Metrics: [
      // engine.399: the engine's IncidentCount / ClearanceRate differ from the reported pair, so a reader that prints them is caught
      { Neighborhood: 'Fruitvale', PropertyCrimeIndex: '40', ViolentCrimeIndex: '30', ResponseTimeAvg: '8.1', ClearanceRate: '0.13', IncidentCount: '14', LastUpdated: String(cycle), ReportedIncidents: '9', ReportingRate: '0.64', ReportedClearance: '0.2' },
      { Neighborhood: 'Rockridge', PropertyCrimeIndex: '20', ViolentCrimeIndex: '10', ResponseTimeAvg: '12.4', ClearanceRate: '0.24', IncidentCount: '5', LastUpdated: String(cycle), ReportedIncidents: '3', ReportingRate: '0.6', ReportedClearance: '0.4' }
    ],
    Neighborhood_Demographics: [
      { Neighborhood: 'Rockridge', Students: '223', Adults: '2000', Seniors: '300', Unemployed: '50', Sick: '60', SchoolQualityIndex: '9', GraduationRate: '95', CollegeReadinessRate: '78', TeacherQuality: '9', Funding: '15000' },
      { Neighborhood: 'Chinatown', Students: '180', Adults: '2100', Seniors: '400', Unemployed: '70', Sick: '125', SchoolQualityIndex: '7', GraduationRate: '87', CollegeReadinessRate: '56', TeacherQuality: '7', Funding: '12000' },
      { Neighborhood: 'Fruitvale', Students: '200', Adults: '1900', Seniors: '250', Unemployed: '60', Sick: '110', SchoolQualityIndex: '8', GraduationRate: '90', CollegeReadinessRate: '60', TeacherQuality: '8', Funding: '13000' },
      { Neighborhood: 'Downtown', Students: '300', Adults: '5000', Seniors: '600', Unemployed: '80', Sick: '', SchoolQualityIndex: '8', GraduationRate: '90', CollegeReadinessRate: '60', TeacherQuality: '8', Funding: '14000' }
    ],
    Cultural_Ledger: [
      { 'CUL-ID': 'CUL-T1', Name: 'Test Rising Musician', RoleType: 'Musician', FameCategory: 'musician', CulturalDomain: 'Arts', Status: 'Active', UniverseLinks: 'POP-90001', FirstSeenCycle: '80', LastSeenCycle: String(cycle), MediaCount: '7', FameScore: '34', TrendTrajectory: 'rising', CityTier: 'Local', Neighborhood: 'Temescal' },
      { 'CUL-ID': 'CUL-T2', Name: 'Test Fading Actor', RoleType: 'Actor', FameCategory: 'actor', CulturalDomain: 'Media', Status: 'Active', UniverseLinks: '', FirstSeenCycle: '60', LastSeenCycle: '98', MediaCount: '21', FameScore: '58', TrendTrajectory: 'fading', CityTier: 'City', Neighborhood: 'Piedmont Ave' },
      { 'CUL-ID': 'CUL-T3', Name: 'Test New Chef', RoleType: 'Chef', FameCategory: 'chef', CulturalDomain: 'Culinary', Status: 'Active', UniverseLinks: 'POP-90003', FirstSeenCycle: String(cycle), LastSeenCycle: String(cycle), MediaCount: '1', FameScore: '12', TrendTrajectory: 'quiet', CityTier: 'Local', Neighborhood: 'Fruitvale' },
      // pipeline.81: the fading side of the file needs a citizen behind it (an unlinked row leaves every slice).
      { 'CUL-ID': 'CUL-T6', Name: 'Test Faded Singer', RoleType: 'Singer', FameCategory: 'musician', CulturalDomain: 'Music', Status: 'Active', UniverseLinks: 'POP-90002', FirstSeenCycle: '50', LastSeenCycle: '97', MediaCount: '18', FameScore: '55', TrendTrajectory: 'fading', CityTier: 'City', Neighborhood: 'Piedmont Ave' },
      // No mentions yet — never makes the talked-about list; the appeared list catches her.
      { 'CUL-ID': 'CUL-T5', Name: 'Test Fresh Poet', RoleType: 'Poet', FameCategory: 'poet', CulturalDomain: 'Literature', Status: 'Active', UniverseLinks: '', FirstSeenCycle: String(cycle - 1), LastSeenCycle: String(cycle - 1), MediaCount: '', FameScore: '8', TrendTrajectory: 'quiet', CityTier: 'Local', Neighborhood: 'Temescal' },
      // Inactive — never rides a slice.
      { 'CUL-ID': 'CUL-T4', Name: 'Test Retired Poet', RoleType: 'Poet', CulturalDomain: 'Literature', Status: 'inactive', UniverseLinks: '', FirstSeenCycle: '40', LastSeenCycle: '70', MediaCount: '3', FameScore: '44', TrendTrajectory: 'quiet', CityTier: 'City', Neighborhood: 'Downtown' }
    ],
    Hospital_Ledger: [
      { POPID: 'POP-90003', Name: 'Test Clinic Patient', Neighborhood: 'Temescal', Cause: 'a workplace accident', AdmitCycle: String(cycle), StatusNow: 'critical' },
      { POPID: 'POP-90002', Name: 'Test Pro Athlete', Neighborhood: 'Downtown', Cause: 'a slide', AdmitCycle: String(cycle), StatusNow: 'recovering' },
      { POPID: 'POP-90009', Name: 'Test Discharged Patient', Neighborhood: 'Temescal', Cause: 'a fall', AdmitCycle: String(cycle - 5), StatusNow: 'active', DischargeCycle: String(cycle - 3), Outcome: 'recovered' }
    ],
    Health_Cause_Queue: [
      { POPID: 'POP-90007', Name: 'Test Queue Patient', Status: 'recovering', StatusStartCycle: '102', CyclesSick: '2', Neighborhood: 'Chinatown', Age: '67', AssignedCause: 'car accident', Processed: '' },
      // Fossil from the retired intake export — zeroed counters, never rides the slice.
      { POPID: 'POP-90008', Name: 'Test Fossil Patient', Status: 'recovering', StatusStartCycle: '0', CyclesSick: '0', Neighborhood: 'Uptown', Age: '79', AssignedCause: 'broken leg', Processed: '' },
      // Already processed by the media room — done, not story material.
      { POPID: 'POP-90009', Name: 'Test Processed Patient', Status: 'active', StatusStartCycle: '101', CyclesSick: '3', Neighborhood: 'Downtown', Age: '50', AssignedCause: 'pneumonia', Processed: 'yes' }
    ],
    Cycle_Weather: [
      { CycleID: String(cycle - 2), Type: 'rain', Temp: '48', Comfort: '0.2', Mood: 'introspective', Streak: '1', StreakType: 'rain' },
      { CycleID: String(cycle - 1), Type: 'rain', Temp: '49', Comfort: '0.2', Mood: 'introspective', Streak: '2', StreakType: 'rain' },
      { CycleID: String(cycle), Type: 'overcast', Temp: '52', Impact: 'moderate', Comfort: '0.5', Mood: 'neutral', Streak: '1', StreakType: 'overcast' }
    ],
    Faith_Organizations: [
      { Organization: 'Test Fellowship', FaithTradition: 'Protestant', Neighborhood: 'Downtown', Congregation: '450', Leader: 'Rev. Test Leader', LeaderPOPID: 'POP-90010', MembersList: '["POP-90001"]', ActiveStatus: 'active' },
      { Organization: 'Test Temple', FaithTradition: 'Buddhist', Neighborhood: 'Chinatown', Congregation: '300', Leader: 'Rev. Test Monk', LeaderPOPID: 'POP-90011', MembersList: '[]', ActiveStatus: 'active' }
    ],
    Community_Programs: [
      { Program_ID: 'PRG-T', Name: 'Test Program', Founder_POPID: 'POP-90001', Neighborhood: 'Downtown', Type: 'mutual-aid', Status: 'active', Founded_Cycle: '100' }
    ],
    Faith_Ledger: [
      { Timestamp: 't3', Cycle: String(cycle), Organization: 'Test Temple', FaithTradition: 'Buddhist', EventType: 'holy_day', EventDescription: 'Vesak observance held', Neighborhood: 'Chinatown', Attendance: '120', Status: 'occurred' },
      { Timestamp: 't2', Cycle: String(cycle - 1), Organization: 'Test Fellowship', FaithTradition: 'Protestant', EventType: 'crisis_response', EventDescription: 'emergency assistance fund activated', Neighborhood: 'Downtown', Attendance: '', Status: 'occurred' },
      // Nine cycles back — outside the 7-cycle window of a weekly seat.
      { Timestamp: 't1', Cycle: String(cycle - 9), Organization: 'Test Fellowship', FaithTradition: 'Protestant', EventType: 'outreach', EventDescription: 'STALE event outside the window', Neighborhood: 'Downtown', Attendance: '30', Status: 'occurred' }
    ],
    Employment_Roster: [
      { BIZ_ID: 'BIZ-T-TRANSIT', POP_ID: 'POP-90020', CitizenName: 'Test Operator', RoleType: 'Transit Operator (AC Transit)', Status: 'Active', MappingLayer: 'existing' },
      { BIZ_ID: 'BIZ-T-BAR', POP_ID: 'POP-90021', CitizenName: 'Test Bartender', RoleType: 'Bartender', Status: 'Active', MappingLayer: 'existing' },
      { BIZ_ID: 'BIZ-T-TRANSIT', POP_ID: 'POP-90022', CitizenName: 'Gone Operator', RoleType: 'Bus driver', Status: 'Inactive', MappingLayer: 'existing' },
      { BIZ_ID: 'BIZ-T-OPD', POP_ID: 'POP-90023', CitizenName: 'Test Chief', RoleType: 'Police Chief', Status: 'Active', MappingLayer: 'existing' },
      { BIZ_ID: 'BIZ-T-FARM', POP_ID: 'POP-90024', CitizenName: 'Test Farmer', RoleType: 'Vertical Farm Systems Engineer', Status: 'Active', MappingLayer: 'existing' }
    ],
    Business_Ledger: [
      { BIZ_ID: 'BIZ-T-TRANSIT', Name: 'Test Transit Agency', Sector: 'Public Transit', Neighborhood: 'Downtown', Employee_Count: '100' },
      { BIZ_ID: 'BIZ-T-BAR', Name: 'BART Bar', Sector: 'Bar / nightlife', Neighborhood: 'Downtown', Employee_Count: '5' },
      { BIZ_ID: 'BIZ-T-OPD', Name: 'Test Police Department', Sector: 'Public Safety', Neighborhood: 'Downtown', Employee_Count: '700' },
      { BIZ_ID: 'BIZ-T-FARM', Name: 'Test Farm Systems', Sector: 'Science', Neighborhood: 'Downtown', Employee_Count: '9' },
      // The district card (BIZ-00016 by ID — canon.5 holds the rename)
      { BIZ_ID: 'BIZ-00016', Name: 'Test Unified School District', Sector: 'Education', Neighborhood: 'City-wide', Employee_Count: '5201', Avg_Salary: '74000', Annual_Revenue: '-15', Growth_Rate: '8' }
    ],
    Story_Hook_Deck: [
      { Cycle: String(cycle), HookId: 'h1', HookType: 'cluster', Domain: 'HEALTH', Neighborhood: 'Chinatown', Priority: '3', HookText: 'Heavy health activity this cycle.', SuggestedJournalist: 'Dr. Lila Mezran', SuggestedAngle: 'general coverage' },
      { Cycle: String(cycle - 1), HookId: 'h0', HookType: 'cluster', Domain: 'HEALTH', Neighborhood: '', Priority: '3', HookText: 'STALE hook.', SuggestedJournalist: 'Dr. Lila Mezran', SuggestedAngle: '' },
      // The engine's deskMap has no FAITH key — this is how a faith hook actually arrives: City Desk, no journalist.
      { Cycle: String(cycle), HookId: 'h2', HookType: 'signal', Domain: 'FAITH', Neighborhood: 'Chinatown', Priority: '2', HookText: 'Notable event: "Test Temple: Vesak observance held". Follow-up recommended.', SuggestedDesks: 'City Desk', SuggestedJournalist: '', SuggestedAngle: '' },
      // EDUCATION hooks route to an "Education Desk" no roster carries and pre-match a culture generalist.
      { Cycle: String(cycle), HookId: 'h3', HookType: 'demographic', Domain: 'EDUCATION', Neighborhood: 'Rockridge', Priority: '2', HookText: 'School-age population growing in Rockridge. Education story opportunity.', SuggestedDesks: 'Education Desk', SuggestedJournalist: 'Sharon Okafor', SuggestedAngle: '' },
      // DROPOUT_WAVE bypasses makeHook — no desk, no journalist, reaches nobody.
      { Cycle: String(cycle), HookId: 'h4', HookType: 'DROPOUT_WAVE', Domain: 'DROPOUT_WAVE', Neighborhood: 'West Oakland', Priority: '', HookText: 'DROPOUT_WAVE: West Oakland graduation rate at 62% — below the 65% line.', SuggestedDesks: '', SuggestedJournalist: '', SuggestedAngle: '' },
      // CELEBRITY is not in the deskMap — falls through to City Desk and a metro generalist.
      { Cycle: String(cycle), HookId: 'h5', HookType: 'signal', Domain: 'CELEBRITY', Neighborhood: 'Downtown', Priority: '2', HookText: 'Notable event: "Test Fading Actor spotted at a gala". Follow-up recommended.', SuggestedDesks: 'City Desk', SuggestedJournalist: 'Dana Reeve', SuggestedAngle: '' },
      // FAME_WATCH is raw-carried — no desk, no journalist.
      { Cycle: String(cycle), HookId: 'h6', HookType: 'FAME_WATCH', Domain: 'CULTURE', Neighborhood: '', Priority: '', HookText: 'FAME_WATCH: Test Rising Musician gaining attention.', SuggestedDesks: '', SuggestedJournalist: '', SuggestedAngle: '' },
      // NEIGHBORHOOD_* are raw-carried too.
      { Cycle: String(cycle), HookId: 'h7', HookType: 'NEIGHBORHOOD_RISING', Domain: 'NEIGHBORHOOD_RISING', Neighborhood: 'Downtown', Priority: '', HookText: 'Downtown is rising — momentum building.', SuggestedDesks: '', SuggestedJournalist: '', SuggestedAngle: '' },
      // ENVIRONMENT routes to the Civic Desk and a non-seat journalist — Noah gets it by domain.
      { Cycle: String(cycle), HookId: 'h8', HookType: 'signal', Domain: 'ENVIRONMENT', Neighborhood: '', Priority: '1', HookText: 'Air quality watch: wildfire smoke drifts in from the hills.', SuggestedDesks: 'Civic Desk', SuggestedJournalist: 'Mags Corliss', SuggestedAngle: '' },
      // engine.254 Task 10 receipts: the engine's own numbers ride in the text; none of these is routed to a journalist.
      { Cycle: String(cycle), HookId: 'h9', HookType: 'COURT_FINE', Domain: 'SAFETY', Neighborhood: 'Fruitvale', Priority: '4', HookText: 'Test Defendant — fined $1200 by the court on a misdemeanor charge (diverted, case J-C101-POP-90040)', SuggestedDesks: '', SuggestedJournalist: '', SuggestedAngle: '' },
      { Cycle: String(cycle), HookId: 'h10', HookType: 'TAX_DAY', Domain: 'CIVIC', Neighborhood: '', Priority: '4', HookText: 'Tax day — the city took in $310.1M in property tax and $92M in business tax; 124 tracked owner households paid $1.1M', SuggestedDesks: '', SuggestedJournalist: '', SuggestedAngle: '' },
      { Cycle: String(cycle), HookId: 'h11', HookType: 'TAX_DAY', Domain: 'CIVIC', Neighborhood: 'Downtown', Priority: '3', HookText: 'Tax day in Downtown — 9 owner households paid $71,800 in property tax', SuggestedDesks: '', SuggestedJournalist: '', SuggestedAngle: '' },
      { Cycle: String(cycle), HookId: 'h12', HookType: 'ALLOCATION_ENDED', Domain: 'CIVIC', Neighborhood: '', Priority: '4', HookText: 'The city\'s weekly budget allocation ends; taxes and court money fund the treasury now', SuggestedDesks: '', SuggestedJournalist: '', SuggestedAngle: '' },
      { Cycle: String(cycle), HookId: 'h13', HookType: 'DEBT_CRISIS', Domain: 'COMMUNITY', Neighborhood: 'Downtown', Priority: '3', HookText: 'the debts crossed a line this week — sleep comes harder now', SuggestedDesks: '', SuggestedJournalist: '', SuggestedAngle: '' },
      { Cycle: String(cycle), HookId: 'h14', HookType: 'DEBT_CRISIS', Domain: 'COMMUNITY', Neighborhood: 'Fruitvale', Priority: '3', HookText: 'the debts crossed a line this week — sleep comes harder now', SuggestedDesks: '', SuggestedJournalist: '', SuggestedAngle: '' },
      { Cycle: String(cycle), HookId: 'h15', HookType: 'DEBT_DEFAULT', Domain: 'COMMUNITY', Neighborhood: 'Fruitvale', Priority: '3', HookText: 'defaulted on the debts — the savings are gone and the record carries it', SuggestedDesks: '', SuggestedJournalist: '', SuggestedAngle: '' },
      { Cycle: String(cycle - 1), HookId: 'h16', HookType: 'TAX_DAY', Domain: 'CIVIC', Neighborhood: '', Priority: '4', HookText: 'STALE tax day', SuggestedDesks: '', SuggestedJournalist: '', SuggestedAngle: '' }
    ],
    // engine.254 Task 10 — the city's money, the court, the care/custody trail (cumulative, Cycle-stamped).
    City_Treasury: [
      { Cycle: String(cycle - 1), Entry: 'OPENING', Amount: '100000000', Counterparty: 'GENERAL-FUND', BalanceAfter: '100000000', Note: 'general fund opens' },
      { Cycle: String(cycle - 1), Entry: 'PREFUNDED', Amount: '0', Counterparty: 'INIT-001', BalanceAfter: '100000000', Note: 'funded before the treasury' },
      { Cycle: String(cycle - 1), Entry: 'REVENUE', Amount: '5000000', Counterparty: 'WEEKLY-ALLOCATION', BalanceAfter: '105000000', Note: 'weekly budget allocation' },
      { Cycle: String(cycle), Entry: 'REVENUE', Amount: '5000000', Counterparty: 'WEEKLY-ALLOCATION', BalanceAfter: '110000000', Note: 'weekly budget allocation' },
      { Cycle: String(cycle), Entry: 'APPROPRIATION', Amount: '-2000000', Counterparty: 'INIT-002', BalanceAfter: '108000000', Note: 'funded in full' },
      { Cycle: String(cycle), Entry: 'REVENUE', Amount: '153351', Counterparty: 'COURT', BalanceAfter: '108153351', Note: '34 cleared charges, fined at the hood rate' },
      { Cycle: String(cycle), Entry: 'REVENUE', Amount: '1200', Counterparty: 'COURT-NAMED', BalanceAfter: '108154551', Note: 'case J-C101-POP-90040, POP-90040, misdemeanor' },
      { Cycle: String(cycle), Entry: 'REVENUE', Amount: '290', Counterparty: 'TICKETS', BalanceAfter: '108154841', Note: 'parking ticket, cop car, POP-90001' }
    ],
    Judicial_Ledger: [
      // resolved this cycle, fined (joined to the COURT-NAMED row by case ID)
      { CaseId: 'J-C101-POP-90040', POPID: 'POP-90040', Name: 'Test Defendant', Neighborhood: 'Fruitvale', ChargeCause: 'a bar fight', ChargeGravity: 'misdemeanor', EntryType: 'arrest', OpenCycle: '101', ArrestCycle: '101', DecisionCycle: String(cycle), StatusNow: 'released', LastTransitionCycle: String(cycle), HeldUntilCycle: '', ResolveCycle: String(cycle), Outcome: 'diverted', CyclesHeld: '2', PriorStatus: 'active', SourceSystem: 'chaos-cars', SourceEventId: 'e1', TransferToId: '', Counterparty: '' },
      // arrested this cycle, held
      { CaseId: 'J-C103-POP-90041', POPID: 'POP-90041', Name: 'Test Held Resident', Neighborhood: 'Fruitvale', ChargeCause: '', ChargeGravity: 'felony', EntryType: 'arrest', OpenCycle: String(cycle), ArrestCycle: String(cycle), DecisionCycle: '', StatusNow: 'held', LastTransitionCycle: String(cycle), HeldUntilCycle: String(cycle + 2), ResolveCycle: '', Outcome: '', CyclesHeld: '0', PriorStatus: 'active', SourceSystem: 'chaos-cars', SourceEventId: 'e2', TransferToId: '', Counterparty: '' },
      // a sports-clock citizen's case: counted, never named on a civic beat
      { CaseId: 'J-C103-POP-90002', POPID: 'POP-90002', Name: 'Test Pro Athlete', Neighborhood: 'Downtown', ChargeCause: '', ChargeGravity: 'misdemeanor', EntryType: 'arrest', OpenCycle: String(cycle), ArrestCycle: String(cycle), DecisionCycle: '', StatusNow: 'pending', LastTransitionCycle: String(cycle), HeldUntilCycle: '', ResolveCycle: '', Outcome: '', CyclesHeld: '0', PriorStatus: 'active', SourceSystem: 'chaos-cars', SourceEventId: 'e3', TransferToId: '', Counterparty: '' },
      // closed three cycles ago — not this cycle's record
      { CaseId: 'J-C99-POP-90042', POPID: 'POP-90042', Name: 'Test Old Case', Neighborhood: 'Rockridge', ChargeCause: '', ChargeGravity: 'misdemeanor', EntryType: 'arrest', OpenCycle: '99', ArrestCycle: '99', DecisionCycle: '100', StatusNow: 'released', LastTransitionCycle: '100', HeldUntilCycle: '', ResolveCycle: '100', Outcome: 'released', CyclesHeld: '1', PriorStatus: 'active', SourceSystem: 'chaos-cars', SourceEventId: 'e0', TransferToId: '', Counterparty: '' }
    ],
    Care_Justice_Census: (() => {
      const row = (system, scope, hood, type, o) => Object.assign({ Cycle: String(cycle), System: system, GeographicScope: scope, Neighborhood: hood, IntakeType: type,
        PopulationBasis: scope === 'city' ? 'covered-sum' : scope === 'unallocated' ? 'tracked-outside-table' : 'hood-table', CoveredPopulation: '1000', MethodVersion: 'cj-2',
        Completeness: 'complete', TotalIntakes: '0', TrackedIntakes: '0', OtherResidentIntakes: '0', OccupancyMeasure: system === 'hospital' ? 'in-care' : 'in-custody',
        OpeningOccupancy: '0', ClosingOccupancy: '0', TrackedOccupancy: '0', OtherResidentOccupancy: '0', BedsOccupied: system === 'hospital' ? '0' : '', TransfersIn: '0', TransfersOut: '0', Exits: '0', Corrections: '0' }, o);
      return [
        // judicial — the typed `arrest` row and the `all` row carry the same numbers: summing both would double the hood
        row('judicial', 'neighborhood', 'Fruitvale', 'arrest', { TotalIntakes: '2', TrackedIntakes: '1', OtherResidentIntakes: '1', ClosingOccupancy: '3', TrackedOccupancy: '1', OtherResidentOccupancy: '2' }),
        row('judicial', 'neighborhood', 'Fruitvale', 'all', { TotalIntakes: '2', TrackedIntakes: '1', OtherResidentIntakes: '1', ClosingOccupancy: '3', TrackedOccupancy: '1', OtherResidentOccupancy: '2' }),
        row('judicial', 'neighborhood', 'Rockridge', 'all', { TotalIntakes: '1', OtherResidentIntakes: '1', ClosingOccupancy: '1', OtherResidentOccupancy: '1' }),
        row('judicial', 'neighborhood', 'Downtown', 'all', { TotalIntakes: '1', TrackedIntakes: '1', ClosingOccupancy: '1', TrackedOccupancy: '1' }),
        row('judicial', 'neighborhood', 'Chinatown', 'all', { Completeness: 'incomplete', TotalIntakes: '5', ClosingOccupancy: '5', OtherResidentOccupancy: '5' }),
        row('judicial', 'unallocated', '', 'all', {}),
        row('judicial', 'city', '', 'all', { TotalIntakes: '4', TrackedIntakes: '2', OtherResidentIntakes: '2', ClosingOccupancy: '5', TrackedOccupancy: '2', OtherResidentOccupancy: '3', Exits: '1' }),
        // hospital
        row('hospital', 'neighborhood', 'Chinatown', 'illness', { TotalIntakes: '4', TrackedIntakes: '1', OtherResidentIntakes: '3', ClosingOccupancy: '6', OtherResidentOccupancy: '6', BedsOccupied: '5' }),
        row('hospital', 'neighborhood', 'Chinatown', 'all', { TotalIntakes: '4', TrackedIntakes: '1', OtherResidentIntakes: '3', ClosingOccupancy: '6', OtherResidentOccupancy: '6', BedsOccupied: '5' }),
        row('hospital', 'neighborhood', 'Temescal', 'all', { TotalIntakes: '1', TrackedIntakes: '1', ClosingOccupancy: '1', TrackedOccupancy: '1', BedsOccupied: '1' }),
        row('hospital', 'neighborhood', 'Downtown', 'all', { TotalIntakes: '1', TrackedIntakes: '1', ClosingOccupancy: '1', TrackedOccupancy: '1', BedsOccupied: '0' }),
        row('hospital', 'city', '', 'all', { TotalIntakes: '6', TrackedIntakes: '3', OtherResidentIntakes: '3', ClosingOccupancy: '8', TrackedOccupancy: '2', OtherResidentOccupancy: '6', BedsOccupied: '6' }),
        // last cycle's rows — never this cycle's
        row('judicial', 'city', '', 'all', { Cycle: String(cycle - 1), TotalIntakes: '99', ClosingOccupancy: '99' })
      ];
    })(),
    LifeHistory_Log: [
      { Timestamp: 'Y2C' + cycle, POPID: 'POP-90001', Name: 'Test Civic Resident', EventTag: 'Work|source:occupation|transit:disruption|neighborhood:Fruitvale', EventText: 'waited out a stalled train at Test Central and walked the last mile', Neighborhood: 'Fruitvale', Cycle: String(cycle) },
      { Timestamp: 'Y2C' + cycle, POPID: 'POP-90003', Name: 'Test Clinic Patient', EventTag: 'Personal|source:base', EventText: 'stood on the platform at 7:40 and counted the minutes', Neighborhood: 'Temescal', Cycle: String(cycle) },
      { Timestamp: 'Y2C' + cycle, POPID: 'POP-90040', Name: 'Test Defendant', EventTag: 'Personal|source:base', EventText: 'cooked for the block', Neighborhood: 'Fruitvale', Cycle: String(cycle) },
      { Timestamp: 'Y2C' + cycle, POPID: 'POP-00155', Name: 'Trevor Shimizu', EventTag: 'Work|source:occupation', EventText: 'rode BART to the office', Neighborhood: 'Laurel', Cycle: String(cycle) },
      { Timestamp: 'Y2C' + (cycle - 1), POPID: 'POP-90004', Name: 'Test Seasonal Resident', EventTag: 'Work|source:occupation|transit:crew', EventText: 'last cycle on the train', Neighborhood: 'Laurel', Cycle: String(cycle - 1) }
    ],
    Story_Seed_Deck: [
      { Cycle: String(cycle), SeedID: 'cs1', Desk: 'culture', Class: 'minor', Domain: 'COMMUNITY', Neighborhood: 'Temescal', What: 'holy_day +0.01', Why: 'x', Citizens: 'POP-90001 Test Civic Resident', CitizenEvents: '', Businesses: '', OtherEntities: '', Magnitude: '0.01', Trend: '', SuggestedJournalist: '', SuggestedAngle: '' }
    ],
    // The Oaks rows live on the shared Oakland feed (Chicago_Sports_Feed is dead legacy, ends C91).
    Oakland_Sports_Feed: [
      { Cycle: String(cycle), SeasonType: 'regular', EventType: 'game-result', TeamsUsed: 'Oaks', NamesUsed: 'Test Oaks Shortstop', Notes: 'Oaks drop another late', Stats: 'Test Oaks Shortstop 2-4, 1 HR', 'Team Record': '12-30', StoryAngle: 'Oaks fall late again', PlayerMood: 'frustrated', EventTrigger: 'late collapse', HomeNeighborhood: 'Jack London', Streak: 'L4', FanSentiment: 'restless', FranchiseStability: 'stable', EconomicFootprint: 'modest' },
      { Cycle: String(cycle - 1), SeasonType: 'regular', EventType: 'game-result', TeamsUsed: 'Oaks', NamesUsed: '', Notes: 'Oaks shut out', Stats: '', 'Team Record': '12-29', StoryAngle: 'blanked at home', PlayerMood: 'flat', EventTrigger: '', HomeNeighborhood: 'Jack London', Streak: 'L3', FanSentiment: 'weary', FranchiseStability: 'stable', EconomicFootprint: 'modest' }
    ]
  };
  const rows = {};
  for (const [tab, list] of Object.entries(tabs)) { writeJsonl(path.join(dir, tab + '.jsonl'), list); rows[tab] = list.length; }
  fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify({ cycle, rows }));
}

let failures = 0;
function ok(label, cond) {
  if (cond) { console.log('  ok — ' + label); return; }
  failures++; console.error('  FAIL — ' + label);
}

try {
  const output = path.join(root, 'output');
  writeDump(path.join(output, 'beats'), CYCLE);
  writeJsonl(path.join(output, 'simulation_ledger_snapshot.jsonl'), [
    { Name: 'Test Civic Resident', POPID: 'POP-90001', RoleType: 'Mechanic', Neighborhood: 'Fruitvale', DebtLevel: '6', DialState: JSON.stringify({ base: { drive: 50 }, debtDefault: { l: CYCLE, n: 1 } }) },
    { Name: 'Test Pro Athlete', POPID: 'POP-90002', RoleType: 'Right Fielder, Test Team', EconomicProfileKey: 'SPORTS_OVERRIDE', Neighborhood: 'Downtown', DebtLevel: '7' },
    { Name: 'Test Clinic Patient', POPID: 'POP-90003', RoleType: 'Line Cook', Neighborhood: 'Temescal', DebtLevel: '5', DialState: JSON.stringify({ base: { drive: 50 }, debtDefault: { l: CYCLE - 20, n: 1 } }) },
    { Name: 'Test Defendant', POPID: 'POP-90040', RoleType: 'Line Cook', Neighborhood: 'Fruitvale', DebtLevel: '2' },
    { Name: 'Test Held Resident', POPID: 'POP-90041', RoleType: 'Warehouse Lead', Neighborhood: 'Fruitvale', DebtLevel: '', DialState: 'not json' },
    { Name: 'Test Seasonal Resident', POPID: 'POP-90004', RoleType: 'Bus Operator', Neighborhood: 'Laurel' },
    { Name: 'Test Queue Patient', POPID: 'POP-90007', RoleType: 'Retired Tailor', Neighborhood: 'Chinatown' },
    { Name: 'Rev. Test Leader', POPID: 'POP-90010', RoleType: 'Senior Pastor / Faith Leader', Neighborhood: 'Downtown' },
    { Name: 'Test Grade Schooler', POPID: 'POP-90030', RoleType: 'Grade Schooler', Neighborhood: 'Rockridge' },
    { Name: 'Test Science Teacher', POPID: 'POP-90031', RoleType: 'High School Science Teacher', Neighborhood: 'Rockridge' },
    { Name: 'Test College Student', POPID: 'POP-90032', RoleType: 'Community College Student', Neighborhood: 'Chinatown' },
    { Name: 'Test Oaks Shortstop', POPID: 'POP-90050', RoleType: 'Shortstop, Test Oaks', Neighborhood: 'Jack London' }
  ]);
  fs.writeFileSync(path.join(output, 'world_summary_c' + CYCLE + '.md'), [
    '# World Summary — Cycle ' + CYCLE, '',
    '**Season:** Winter | **Weather:** 49°F overcast', '',
    '## Who Lived It (cycle ' + CYCLE + ')', '', '### Health (1)',
    '- POP-90004 Test Seasonal Resident — dealt with a seasonal health concern (Laurel)', '',
    '## Chaos Events (Chaos_Cars, cycle ' + CYCLE + ' — 3 total)', '',
    '| Vehicle | Outcome | Target | Metric | Magnitude | Floor fired |', '|---|---|---|---|---|---|',
    '| bart_train | stalled_train | citizen POP-90003 (T4) | Sentiment | -0.05 | FALSE |',
    '| pge_truck | planned_shutoff | neighborhood Laurel | Sentiment | -0.11 | FALSE |',
    '| cop_car | ticket | business BIZ-00013 | Growth_Rate | -1 | FALSE |', '',
    '**Narrative seeds:**', '- bart_train → POP-90003: the 7:40 sat dark between Test Central and Test North', '- pge_truck → Laurel: a planned shutoff', '',
    '## Three-Cycle Trends', '', '- nothing'
  ].join('\n'));

  console.log('transit:');
  const t = transit.buildTransitSlice(CYCLE, { root });
  ok('kind', t.kind === 'beat-transit' && t.prewrite.schema === 'BEAT-SLICE-1');
  ok('no code-picked lead station (pipeline.111)', t.story.label === 'the transit and infrastructure record of C103' && t.story.hookLine === '' && t.prewrite.hooks.length === 0);
  ok('station fact with delta', t.facts.some(f => /Test Central: ridership 1,600 \(\+600 vs C102\), on-time 75% \(-5 pts\), Test Corridor — above-average ridership/.test(f.text)));
  ok('Factors names the why when present', t.facts.some(f => /Test North: ridership 450 \(-50 vs C102\), on-time 92% \(\+2 pts\) — game day: Test Park; storm front/.test(f.text)));
  ok('corridor facts are traffic rows, not pseudo-stations', t.facts.some(f => /Test Freeway: traffic index 65 \(\+15 vs C102\) — heavy congestion; weather-related slowdowns/.test(f.text)));
  ok('corridor deltas do not collide', t.facts.some(f => /Test Avenue: traffic index 38 \(-2 vs C102\) — light traffic/.test(f.text)));
  ok('inventory counts stations + corridors, ridership sums stations only', t.facts.some(f => /2 stations \+ 2 corridors on the record this cycle; total ridership 2,050 \(C102: 1,500\)/.test(f.text)));
  ok('every fact sourced (beats tabs, or the world summary for the chaos table)', t.facts.every(f => /output\/beats\/|output\/world_summary_c103\.md/.test(f.src)));
  ok('workers by BIZ_ID join only', t.citizens.filter(c => /Employment_Roster/.test(c.why)).length === 1 && t.story.citizens[0] === 'Test Operator (POP-90020)');
  ok('bartender at "BART Bar" never attaches', !JSON.stringify(t.citizens).includes('Bartender'));
  ok('profile shape', t.citizens[0].profile === 'Test Operator — Transit Operator (AC Transit) — Test Transit Agency');
  // TRANSIT-SLICE-2 — the week header, the chaos car on the line, the citizens who lived a transit line
  ok('version bumped (cache refuses the old slice)', t.version === 'TRANSIT-SLICE-5');
  ok('week header unions the engine causes once', (() => { const w = t.facts.find(f => /^The week on the line — every cause on the record this cycle, once: /.test(f.text)); return !!w && /game day: Test Park; storm front/.test(w.text) && (w.text.match(/storm front/g) || []).length === 1; })());
  ok('day type: no frame = ordinary weekday', t.facts.some(f => /^Day type this cycle: ordinary weekday — no citywide cut\./.test(f.text)));
  ok('weather on the record', t.facts.some(f => f.text === 'Weather this cycle: overcast, 52°F' && /Cycle_Weather/.test(f.src)));
  // pipeline.111: no game lines (builder 2026-11-23)
  ok('chaos: the bart_train hit lands with its seed and the carry rule', t.facts.some(f => /^Chaos car on the line this cycle: bart_train — stalled train → citizen POP-90003 \(T4\) \(Sentiment -0\.05\) — the 7:40 sat dark between Test Central and Test North\. A train hit carries one cycle: it reaches the platforms on NEXT cycle/.test(f.text) && /world_summary_c103\.md ## Chaos Events/.test(f.src)));
  ok('chaos: a hit on AC Transit (BIZ-00013) lands, a Laurel shutoff does not', t.facts.some(f => /cop_car — ticket → business BIZ-00013/.test(f.text)) && !t.facts.some(f => /pge_truck/.test(f.text)));
  ok('chaos citizen target becomes a source', t.citizens.some(c => c.popid === 'POP-90003' && /the chaos car found them this cycle: bart_train stalled train/.test(c.why)));
  ok('tagged transit line is a source, labelled', t.citizens.some(c => c.popid === 'POP-90001' && /lived it this cycle \(rode the disruption\): "waited out a stalled train at Test Central and walked the last mile"/.test(c.why)));
  ok('text-matched line merges onto the same person', t.citizens.filter(c => c.popid === 'POP-90003').length === 1 && t.citizens.some(c => c.popid === 'POP-90003' && /stood on the platform at 7:40/.test(c.why)));
  ok('the reporter is not his own source; prior-cycle lines and non-transit lines stay off', !t.citizens.some(c => c.popid === 'POP-00155' || c.popid === 'POP-90004' || c.popid === 'POP-90040'));
  // pipeline.111: no hook line
  ok('pointers name the life log and the chaos section', t.pointers.some(p => /LifeHistory_Log\.jsonl Cycle 103/.test(p)) && t.pointers.some(p => /world_summary_c103\.md ## Chaos Events/.test(p)));

  // engine.290 move 3: a rebase cycle prints no deltas, no mover, no total comparison
  {
    const rb = fs.mkdtempSync(path.join(os.tmpdir(), 'godworld-beat-slices-rebase-'));
    const beats = path.join(rb, 'output', 'beats');
    writeDump(beats, CYCLE);
    writeJsonl(path.join(beats, 'Transit_Metrics.jsonl'), [
      { Cycle: String(CYCLE - 1), Station: 'Test Central', RidershipVolume: '12500', OnTimePerformance: '0.85', TrafficIndex: '50', Corridor: '', Notes: '' },
      { Cycle: String(CYCLE - 1), Station: '', RidershipVolume: '0', OnTimePerformance: '0.85', TrafficIndex: '70', Corridor: 'Test Freeway', Notes: '' },
      { Cycle: String(CYCLE), Station: 'Test Central', RidershipVolume: '6000', OnTimePerformance: '0.84', TrafficIndex: '', Corridor: '', Notes: '', Factors: 'weekend; holiday: Easter (major); base: ledger; rebased' },
      { Cycle: String(CYCLE), Station: '', RidershipVolume: '', OnTimePerformance: '', TrafficIndex: '58', Corridor: 'Test Freeway', Notes: '', Factors: 'weekend; holiday: Easter (major); base: ledger; rebased' }
    ]);
    const rt = transit.buildTransitSlice(CYCLE, { root: rb });
    ok('rebase: total says not comparable', rt.facts.some(f => f.text.indexOf('total ridership 6,000 (rebased this cycle — not comparable)') >= 0));
    ok('rebase: no station delta', rt.facts.some(f => /Test Central: ridership 6,000 \(rebased this cycle — not comparable\), on-time 84%/.test(f.text)) && !rt.facts.some(f => /vs C102/.test(f.text)));
    ok('rebase: no corridor delta', rt.facts.some(f => /Test Freeway: traffic index 58 \(rebased this cycle — not comparable\)/.test(f.text)));
    ok('rebase: the label says not comparable', /rebased this cycle — not comparable/.test(rt.story.label));
    ok('day type: the Factors frame is read as the citywide cut, major holiday outranks weekend', rt.facts.some(f => /^Day type this cycle: holiday: Easter \(major\) — riders cut citywide by the major-holiday rule \(outranks the weekend; the two never stack\)\./.test(f.text)));
    ok('rebase root has no world_summary: no chaos fact, no throw', !rt.facts.some(f => /[Cc]haos car/.test(f.text)) && !rt.pointers.some(p => /Chaos Events/.test(p)));
    fs.rmSync(rb, { recursive: true, force: true });
  }

  console.log('health:');
  const h = health.buildHealthSlice(CYCLE, { root });
  ok('no code-picked hood (pipeline.111)', h.hood === null && h.story.label === 'the health record of C103');
  ok('sick table fact', /Sick residents by neighborhood: Chinatown 125, Fruitvale 110, Rockridge 60 — 295 across 3 neighborhoods/.test(h.facts[0].text));
  ok('hospital row named with ledger role', h.citizens.some(c => c.popid === 'POP-90003' && c.role === 'Line Cook'));
  ok('queue row named', h.facts.some(f => /Test Queue Patient \(Chinatown\), 67 — recovering, car accident, 2 cycles/.test(f.text)));
  ok('queue fossil (StatusStartCycle 0) never rides', !JSON.stringify(h).includes('Test Fossil Patient'));
  ok('processed queue row never rides', !JSON.stringify(h).includes('Test Processed Patient'));
  ok('pipeline.73: the athlete on the hospital record is named — citizens are citizens', h.citizens.some(c => c.popid === 'POP-90002' && c.why === 'on Hospital_Ledger this cycle'));
  ok('engine.364: a stay out of care comes off the beat (builder: "once they are out of care they should come off the beat")', !JSON.stringify(h).includes('Test Discharged Patient'));
  ok('no prev/ → typed state', h.prewrite.deltas.state === 'NO_PRIOR_CYCLE');
  ok('world-summary Health resident joins the slice', h.citizens.some(c => c.popid === 'POP-90004' && c.role === 'Bus Operator') &&
    h.facts.some(f => /Test Seasonal Resident dealt with a seasonal health concern/.test(f.text) && /world_summary_c103\.md/.test(f.src)));
  ok('no hooks (pipeline.111)', h.prewrite.hooks.length === 0);
  // p133: the city's numbers only — no tracked / other-resident split; the people in care by name under "in care:".
  ok('care trail: city line off the city scope only', h.facts.some(f => f.text === 'Citywide hospital this cycle: 6 admissions; 0 in care at the open, 8 at the close, 6 beds occupied' && /Care_Justice_Census.*city$/.test(f.src)));
  ok('care trail: hood line = sick → admissions → in care → beds, typed row never added to the all row; no name, nothing more', h.facts.some(f => f.text === 'Chinatown: 0 in care at the open; 125 sick residents → 4 admissions → 0 left care → 6 in care at the close → 5 beds occupied'));
  // Temescal has no Neighborhood_Demographics row in this fixture → no demand clause; the trail still reads.
  ok('care trail: the patient named off the hospital record', h.facts.some(f => f.text === 'Temescal: 0 in care at the open; 1 admission → 0 left care → 1 in care at the close → 1 beds occupied; in care: Test Clinic Patient'));
  ok('care trail: the athlete in care is named on the block line', h.facts.some(f => f.text === 'Downtown: 0 in care at the open; 1 admission → 0 left care → 1 in care at the close → 0 beds occupied; in care: Test Pro Athlete'));
  ok('p133: no method word in the health record (facts or the page)', !h.facts.some(f => METHOD_WORDS.test(f.text)) && !METHOD_WORDS.test(K.wire(health.SEAT).formatMarkdown(h)));
  ok('no hook line (pipeline.111)', h.story.hookLine === '');

  console.log('schools:');
  // Enrollment moves: stage a prior-cycle demographics dump for this section only.
  const prevDir = path.join(output, 'beats', 'prev');
  fs.mkdirSync(prevDir, { recursive: true });
  writeJsonl(path.join(prevDir, 'Neighborhood_Demographics.jsonl'), [
    { Neighborhood: 'Rockridge', Students: '223', SchoolQualityIndex: '9' },
    { Neighborhood: 'Chinatown', Students: '175', SchoolQualityIndex: '7' },
    { Neighborhood: 'Fruitvale', Students: '200', SchoolQualityIndex: '8' }
  ]);
  fs.writeFileSync(path.join(prevDir, 'meta.json'), JSON.stringify({ cycle: CYCLE - 1, rows: { Neighborhood_Demographics: 3 } }));
  const s = schools.buildSchoolsSlice(CYCLE, { root });
  ok('no code-picked hood: every hood row, no strongest/weakest pick (pipeline.111)', s.hood === null && s.story.label === 'the schools and youth record of C103');
  ok('row fact', s.facts.some(f => /Chinatown: school quality index 7, graduation 87%, college-ready 56%, teacher quality 7, funding 12,000, 180 students/.test(f.text)));
  ok('enrollment movement leads', /Enrollment moved: Chinatown \+5 students vs C102/.test(s.facts[0].text));
  ok('static quality table says so plainly', s.facts.some(f => /quality table is unchanged since C102/.test(f.text)));
  ok('the district rides as a school on the ledger', s.facts.some(f => /^Test Unified School District \(Education\), City-wide — 5,201 employees/.test(f.text) && /Business_Ledger\.jsonl BIZ-00016/.test(f.src)));
  ok('no hooks (pipeline.111)', s.prewrite.hooks.length === 0);
  ok('no address-picked residents: people come from the schools roster and the cycle\'s lines', !s.citizens.some(c => /on the ledger in Chinatown \(Simulation_Ledger\)/.test(c.why)));
  ok('an empty record sits her out', schools.sitsOutWhenEmpty === true);
  fs.rmSync(prevDir, { recursive: true, force: true });

  console.log('environment:');
  const e = environment.buildEnvironmentSlice(CYCLE, { root });
  // pipeline.111 (builder 2026-11-23): no code-written label or angle; the weather track rides as the record.
  ok('no code-written angle, no hook', e.story.label === 'the weather and environment record of C103' && e.prewrite.hooks.length === 0);
  ok('recent cycles fact', e.facts.some(f => /Last 2 cycles: C101 rain 48°F, C102 rain 49°F/.test(f.text)));
  ok('an empty weather record sits him out', environment.sitsOutWhenEmpty === true);
  ok('impact column read', e.facts[0].text.includes('impact moderate'));

  console.log('faith:');
  const f = faith.buildFaithSlice(CYCLE, { root });
  ok('seat POPID is the ledger\'s Graye (POP-00012), not Sharon Okafor', f.seat.popid === 'POP-00012');
  // pipeline.111 (builder 2026-11-23): no congregation in focus; every congregation, every leader, the week's events.
  ok('week events lead, crisis before holy_day even a cycle older', /^Test Fellowship \(Downtown\), C102 — crisis response: emergency assistance fund activated/.test(f.facts[0].text) &&
    f.facts[1] && /^Test Temple \(Chinatown\), C103 — holy day: Vesak observance held \(attendance 120\)/.test(f.facts[1].text));
  ok('event outside the 7-cycle window never rides', !JSON.stringify(f.facts).includes('STALE event'));
  ok('every congregation rides; none in focus, no angle, no hook', ['Test Temple', 'Test Fellowship'].every(n => f.facts.some(x => x.text.startsWith(n + ' — '))) &&
    !f.facts.some(x => /^In focus/.test(x.text)) && f.prewrite.hooks.length === 0 && f.hood === null);
  ok('event-org leader joins the people on the record with the event', f.citizens.some(c => c.popid === 'POP-90010' && /crisis response, C102/.test(c.why)));
  ok('an empty faith record sits him out', faith.sitsOutWhenEmpty === true);
  ok('every fact sourced', f.facts.every(x => /output\/beats\//.test(x.src)));
  ok('culture desk', f.seat.desk === 'culture');

  console.log('safety:');
  const r = safety.buildSafetySlice(CYCLE, { root });
  ok('no code-picked hood (pipeline.111)', r.hood === null && r.story.label === 'the public safety record of C103');
  ok('every hood row rides, Rockridge included', r.facts.some(x => /^Rockridge: 3 incidents, response 12.4 min, clearance 40%/.test(x.text)));
  ok('public-safety staff by BIZ_ID join only (plus the court record\'s defendants)', r.story.citizens.includes('Test Chief (POP-90023)') && r.story.citizens.length === 4 && r.story.citizens.includes('Test Pro Athlete (POP-90002)') && !r.story.citizens.some(c => /Operator|Bartender|Farmer/.test(c)));
  ok('"Vertical Farm Systems Engineer" never matches a safety regex', !JSON.stringify(r.citizens).includes('Farmer'));
  ok('legacy loadSafetySlice export still works', typeof safety.loadSafetySlice === 'function');
  ok('court: resolved case joined to its fine, prose carries no case ID', r.facts.some(f => f.text === 'COURT: Test Defendant (Fruitvale) — misdemeanor charge after a bar fight, released, outcome diverted this cycle, fined $1,200 by the court' && /Judicial_Ledger.*J-C101-POP-90040$/.test(f.src)));
  ok('court: arrested this cycle and held', r.facts.some(f => f.text === 'COURT: Test Held Resident (Fruitvale) — felony charge, arrested this cycle, in custody (held)'));
  ok('court: old case never rides; the athlete\'s case is named like anyone\'s, no sports-desk aside', !JSON.stringify(r).includes('Test Old Case') && r.facts.some(f => f.text === 'COURT: Test Pro Athlete (Downtown) — misdemeanor charge, arrested this cycle, in custody (pending)') && !r.facts.some(f => /sports desks/.test(f.text)) && !('sportsCases' in r.court));
  ok('court: defendants are people on the record', r.citizens.some(c => c.popid === 'POP-90040' && c.role === 'Line Cook' && /court record/.test(c.why)) && r.citizens.some(c => c.popid === 'POP-90041' && /in custody/.test(c.why)));
  ok('court: COURT_FINE hook deduped against the case it names', !r.facts.some(f => /^COURT: Test Defendant — fined/.test(f.text)));
  // p133: the city's numbers only — no tracked / other-resident split; the people held by name under "in custody:".
  ok('custody trail: city line', r.facts.some(f => f.text === 'Citywide custody this cycle: 4 arrests; 0 in custody at the open, 5 at the close; 1 left custody'));
  ok('custody trail: incidents → arrests → in custody with the person held, by name', r.facts.some(f => f.text === 'Fruitvale: 0 in custody at the open; 9 incidents → 2 arrests → 0 left custody → 3 in custody at the close; in custody: Test Held Resident'));
  ok('custody trail: no one named, nothing more', r.facts.some(f => f.text === 'Rockridge: 0 in custody at the open; 3 incidents → 1 arrest → 0 left custody → 1 in custody at the close'));
  ok('p133: no method word in the safety record (facts or the page)', !r.facts.some(f => METHOD_WORDS.test(f.text)) && !METHOD_WORDS.test(K.wire(safety.SEAT).formatMarkdown(r)));
  ok('custody trail: incomplete scope withholds its numbers', r.facts.some(f => f.text === 'Chinatown: census incomplete this cycle — numbers withheld'));
  ok('custody trail: never the unallocated or prior-cycle rows', !JSON.stringify(r.facts).includes('99'));
  ok('no hooks (pipeline.111)', r.prewrite.hooks.length === 0);
  ok('no hook line (pipeline.111)', r.story.hookLine === '');
  ok('every safety fact sourced to disk', r.facts.every(f => /^output\//.test(f.src)));

  console.log('culture lane (kai / sharon / maria):');
  const k = arts.buildArtsSlice(CYCLE, { root });
  // POP-90001 lives in Fruitvale on the snapshot; the Cultural_Ledger row says Temescal (a staged sighting).
  // The citizen row wins — that column is where the engine staged a sighting, never a residence.
  // pipeline.111 (builder 2026-11-22: "1 - both, 2 - approved"): Kai's record is the arts and its other media.
  ok('kai: an arts figure carries role, domain, home hood, trajectory and fame', k.facts.some(f => f.text === 'Test Rising Musician (Musician), Arts, Fruitvale — rising (fame 34), 7 media mentions'));
  ok('kai: a Music figure rides; a Culinary figure and an inactive one do not', k.facts.some(f => /^Test Faded Singer \(Singer\), Music/.test(f.text)) && !JSON.stringify(k.facts).includes('Test New Chef') && !JSON.stringify(k.facts).includes('Test Retired Poet'));
  ok('kai: a figure with no ledger citizen is off', !JSON.stringify(k.facts).includes('Test Fading Actor'));
  ok('kai: the figure is a person on his list', k.citizens.some(c => c.popid === 'POP-90001' && /Musician on the culture record/.test(c.profile)));
  ok('kai: no code-written angle, no hook, no seed', k.prewrite.hooks.length === 0 && !k.facts.some(f => /CITY SEED/.test(f.text)));
  ok('kai: an empty arts record sits him out', arts.sitsOutWhenEmpty === true);
  // pipeline.111 (builder 2026-11-21): Sharon's record is the city's evenings, not the fame file.
  const wsPath = path.join(output, 'world_summary_c' + CYCLE + '.md');
  const wsBefore = fs.readFileSync(wsPath, 'utf8');
  fs.writeFileSync(wsPath, [
    '## Evening Texture (Riley_Digest cycle ' + CYCLE + ')', '',
    '- **Nightlife:** **Test Bar** (Downtown). Volume 3, vibe quiet.',
    '- **City events:** The Test Family Block Party', '',
    '## What Moved', '', '### city-event (1)', '- city-event | The Test Family Block Party (Fruitvale) | Fruitvale | mag 0.02', '',
    '### lifestyle-sighting (1)', '- sighting | Test Civic Resident spotted at Test Bar | Downtown | mag 0.01 | targets BIZ-00001', '',
    '### other (1)', '- game-night-texture | The town watched — game night shaped 2 citizen day(s) | mag 2 | targets POP-90001', ''
  ].join('\n'));
  const lifeRows = [
    { POPID: 'POP-90001', Name: 'Test Civic Resident', EventTag: 'PrevEvening-Outabout-Up-S|source:prevEvening|evening:crowd', EventText: 'heard Downtown was packed last night', Neighborhood: 'Downtown', Cycle: String(CYCLE) },
    { POPID: 'POP-90002', Name: 'x', EventTag: 'PrevEvening-Outabout-Up-S|source:prevEvening|evening:nightlife', EventText: 'stood by the bar while the DJ played', Neighborhood: 'Fruitvale', Cycle: String(CYCLE) },
    { POPID: 'POP-90002', Name: 'x', EventTag: 'Sports-Moved|source:sports', EventText: 'not an evening line', Neighborhood: 'Fruitvale', Cycle: String(CYCLE) },
    { POPID: 'POP-00159', Name: 'Sharon Okafor', EventTag: 'PrevEvening-Outabout-Up-S|source:prevEvening|evening:nightlife', EventText: 'her own night', Neighborhood: 'Rockridge', Cycle: String(CYCLE) },
    { POPID: 'POP-90003', Name: 'y', EventTag: 'PrevEvening|source:prevEvening|evening:nightlife', EventText: 'last cycle', Neighborhood: 'Fruitvale', Cycle: String(CYCLE - 1) }
  ];
  const lifePath = path.join(output, 'beats', 'LifeHistory_Log.jsonl');
  const lifeBefore = fs.readFileSync(lifePath, 'utf8');
  fs.appendFileSync(lifePath, (lifeBefore.endsWith('\n') ? '' : '\n') + lifeRows.map(r => JSON.stringify(r)).join('\n') + '\n');
  const sh = lifestyle.buildLifestyleSlice(CYCLE, { root });
  fs.writeFileSync(lifePath, lifeBefore);   // the shared fixture goes back for the seats after hers
  fs.writeFileSync(wsPath, wsBefore);
  ok('sharon: the evening texture rides as the record', sh.facts.some(f => /^Nightlife: Test Bar \(Downtown\)/.test(f.text) && /Evening Texture/.test(f.src)));
  ok('sharon: city-event, sighting and game-night rows ride as written', ['city-event | The Test Family Block Party', 'sighting | Test Civic Resident spotted at Test Bar', 'game-night-texture | The town watched'].every(t => sh.facts.some(f => f.text.startsWith(t))));
  ok('sharon: no fame-file row and no code-written angle on the record', !sh.facts.some(f => /fading|the city knows them|fame/.test(f.text)) && sh.prewrite.hooks.length === 0);
  ok('sharon: a sighted citizen resolves to the ledger with where they were', sh.citizens[0] && sh.citizens[0].popid === 'POP-90001' && /spotted at Test Bar/.test(sh.citizens[0].profile));
  ok('sharon: an evening line is the reason a citizen is on her list (nightlife first)', sh.citizens.some(c => c.popid === 'POP-90002' && /stood by the bar while the DJ played/.test(c.profile)));
  ok('sharon: never her own source; only this cycle\'s evening lines', !sh.citizens.some(c => c.popid === 'POP-00159' || c.popid === 'POP-90003'));
  ok('sharon: an empty evening record sits her out', lifestyle.sitsOutWhenEmpty === true);
  // pipeline.111 (builder 2026-11-21: "following the Sharon mold"): Maria's record is every hood and its people.
  const texPath = path.join(output, 'neighborhood_texture_c' + CYCLE + '.md');
  const texBefore = fs.existsSync(texPath) ? fs.readFileSync(texPath, 'utf8') : null;
  fs.writeFileSync(texPath, '### Downtown\n\nThe block feels alive.\n\n### Fruitvale\n\nA quiet week on the avenue.\n');
  const hoodLifePath = path.join(output, 'beats', 'LifeHistory_Log.jsonl');
  const hoodLifeBefore = fs.readFileSync(hoodLifePath, 'utf8');
  const hoodRows = [
    { POPID: 'POP-90001', Name: 'Test Civic Resident', EventTag: 'Neighborhood-Outabout-Up-S|source:nbhdState', EventText: 'pointed a stranger to the new shop', Neighborhood: 'Downtown', Cycle: String(CYCLE) },
    { POPID: 'POP-90002', Name: 'a', EventTag: 'Neighborhood-Sociability-Up-S|source:communityLife', EventText: 'read the flyer on the board', Neighborhood: 'Downtown', Cycle: String(CYCLE) },
    { POPID: 'POP-90003', Name: 'b', EventTag: 'Neighborhood-Warmth-Up-S|source:neighborhood', EventText: 'a third Downtown line', Neighborhood: 'Downtown', Cycle: String(CYCLE) },
    { POPID: 'POP-90007', Name: 'c', EventTag: 'Neighborhood-Warmth-Up-S|source:neighborhood', EventText: 'felt lucky to live here', Neighborhood: 'Fruitvale', Cycle: String(CYCLE) },
    { POPID: 'POP-00013', Name: 'Maria Keen', EventTag: 'Neighborhood|source:neighborhood', EventText: 'her own block', Neighborhood: 'Lake Merritt', Cycle: String(CYCLE) },
    { POPID: 'POP-90008', Name: 'd', EventTag: 'Sports-Moved|source:sports', EventText: 'not a block line', Neighborhood: 'Fruitvale', Cycle: String(CYCLE) }
  ];
  fs.appendFileSync(hoodLifePath, (hoodLifeBefore.endsWith('\n') ? '' : '\n') + hoodRows.map(r => JSON.stringify(r)).join('\n') + '\n');
  const m = neighborhood.buildNeighborhoodSlice(CYCLE, { root });
  ok('maria: every hood\'s texture paragraph rides as the record', ['Downtown: The block feels alive.', 'Fruitvale: A quiet week on the avenue.'].every(t => m.facts.some(f => f.text === t && /neighborhood_texture_c103\.md/.test(f.src))));
  ok('maria: programs ride as a count per hood; names and founders are her sheet tool (builder 2026-11-23)', m.facts.some(f => /active community programs: .*Downtown \d/.test(f.text)) && !m.facts.some(f => /founded by/.test(f.text)));
  ok('maria: residents carry their own block line; one a hood, never herself, never a non-block line', (() => {
    const pops = m.citizens.map(c => c.popid);
    return m.citizens.some(c => c.popid === 'POP-90001' && /pointed a stranger to the new shop/.test(c.profile)) &&
      pops.includes('POP-90007') && !pops.includes('POP-90002') && !pops.includes('POP-90003') && !pops.includes('POP-00013') && !pops.includes('POP-90008');
  })());
  ok('maria: no code-picked hood, no hook, no custody/care/debt line, no city tax total', m.hood === null && m.prewrite.hooks.length === 0 && !m.facts.some(f => /custody|in care at the close|debt|Tax day —/.test(f.text)));
  // pipeline.131 Cut 9 (builder 2026-12-09): each paying hood's own tax-day line rides as that hood's fact; the stale Cycle's does not
  ok('maria: a paying hood\'s tax-day line', (() => {
    const hk = path.join(output, 'beats', 'Story_Hook_Deck.jsonl');
    const had = fs.existsSync(hk) ? fs.readFileSync(hk, 'utf8') : null;
    writeJsonl(hk, [
      { Cycle: String(CYCLE), HookType: 'TAX_DAY', Neighborhood: '', HookText: 'Tax day — the city took in $1M' },
      { Cycle: String(CYCLE), HookType: 'TAX_DAY', Neighborhood: 'Downtown', HookText: 'Tax day in Downtown — 9 owner households paid $71,800 in property tax' },
      { Cycle: String(CYCLE - 1), HookType: 'TAX_DAY', Neighborhood: 'Fruitvale', HookText: 'Tax day in Fruitvale — STALE' },
      { Cycle: String(CYCLE), HookType: 'DEBT_CRISIS', Neighborhood: 'Downtown', HookText: 'a debt line' }
    ]);
    const x = neighborhood.buildNeighborhoodSlice(CYCLE, { root });
    if (had === null) fs.rmSync(hk); else fs.writeFileSync(hk, had);
    const tax = x.facts.filter(f => /^Tax day/.test(f.text));
    return tax.length === 1 && tax[0].text === 'Tax day in Downtown — 9 owner households paid $71,800 in property tax' && /Story_Hook_Deck\.jsonl @C\d+ TAX_DAY Downtown/.test(tax[0].src);
  })());
  ok('maria: no hook deck on disk — no tax line, no throw', (() => {
    const hk = path.join(output, 'beats', 'Story_Hook_Deck.jsonl');
    const had = fs.existsSync(hk) ? fs.readFileSync(hk, 'utf8') : null;
    if (had !== null) fs.rmSync(hk);
    const x = neighborhood.buildNeighborhoodSlice(CYCLE, { root });
    if (had !== null) fs.writeFileSync(hk, had);
    return !x.empty && !x.facts.some(f => /^Tax day/.test(f.text));
  })());
  ok('maria: hood population movement vs prev/', (() => {
    const pd = path.join(output, 'beats', 'prev');
    fs.mkdirSync(pd, { recursive: true });
    writeJsonl(path.join(pd, 'Neighborhood_Demographics.jsonl'), [
      { Neighborhood: 'Downtown', Students: '290', Adults: '4950', Seniors: '600' }
    ]);
    fs.writeFileSync(path.join(pd, 'meta.json'), JSON.stringify({ cycle: CYCLE - 1, rows: { Neighborhood_Demographics: 1 } }));
    const x = neighborhood.buildNeighborhoodSlice(CYCLE, { root });
    fs.rmSync(pd, { recursive: true, force: true });
    return x.facts.some(f => /Downtown this cycle: 300 students, 5,000 adults, 600 seniors, 80 unemployed — moved vs C102: \+10 students, \+50 adults/.test(f.text));
  })());
  // pipeline.131 Cut 6: a hood whose head-count held but whose sick count moved is printed, not skipped (Rockridge fixture)
  ok('maria: unemployed / sick movement alone puts a hood on the record', (() => {
    const pd = path.join(output, 'beats', 'prev');
    fs.mkdirSync(pd, { recursive: true });
    writeJsonl(path.join(pd, 'Neighborhood_Demographics.jsonl'), [
      { Neighborhood: 'Rockridge', Students: '223', Adults: '2000', Seniors: '300', Unemployed: '50', Sick: '63' }
    ]);
    fs.writeFileSync(path.join(pd, 'meta.json'), JSON.stringify({ cycle: CYCLE - 1, rows: { Neighborhood_Demographics: 1 } }));
    const x = neighborhood.buildNeighborhoodSlice(CYCLE, { root });
    fs.rmSync(pd, { recursive: true, force: true });
    return x.facts.some(f => /Rockridge this cycle: 223 students, 2,000 adults, 300 seniors, 50 unemployed, 60 sick — moved vs C102: -3 sick$/.test(f.text));
  })());
  ok('maria: deltas typed', m.prewrite.deltas && (m.prewrite.deltas.state === 'NO_PRIOR_CYCLE' || m.prewrite.deltas.state === 'PRIOR_CYCLE_ON_DISK'));
  ok('maria: an empty neighborhood record sits her out', neighborhood.sitsOutWhenEmpty === true);
  fs.writeFileSync(hoodLifePath, hoodLifeBefore);
  if (texBefore == null) fs.unlinkSync(texPath); else fs.writeFileSync(texPath, texBefore);

  console.log('engine.254 Task 10 — empty tabs (the live shape until the first fire):');
  {
    const bd = path.join(output, 'beats');
    const keep = {};
    for (const tab of ['City_Treasury', 'Judicial_Ledger', 'Care_Justice_Census']) { keep[tab] = fs.readFileSync(path.join(bd, tab + '.jsonl'), 'utf8'); fs.writeFileSync(path.join(bd, tab + '.jsonl'), ''); }
    const r0 = safety.buildSafetySlice(CYCLE, { root });
    const h0 = health.buildHealthSlice(CYCLE, { root });
    const m0 = neighborhood.buildNeighborhoodSlice(CYCLE, { root });
    // The COURT_FINE receipt on the hook deck still rides (it is the engine's own line); nothing is read off the empty tabs.
    ok('safety slice stands on the crime table alone, no court-record or custody fact', !r0.empty && !r0.facts.some(f => /custody|charges →|Judicial_Ledger|Care_Justice/.test(f.text + ' ' + f.src)) && r0.citizens.length === 1);
    ok('health slice stands, no care-trail fact', !h0.empty && !h0.facts.some(f => /in care at the close/.test(f.text)));
    ok('maria stands on programs and population with the court and care tabs empty', !m0.empty && !m0.facts.some(f => /charges →/.test(f.text)));
    ok('typed empty states on the slice', r0.custodyTrail && r0.custodyTrail.state === 'NO_ROWS' && r0.court.state === 'NO_CASES' && h0.careTrail.state === 'NO_ROWS');
    for (const tab of Object.keys(keep)) fs.writeFileSync(path.join(bd, tab + '.jsonl'), keep[tab]);
  }

  console.log('hood illness spike — neighbours on the health slice:');
  {
    // The shared fixture sits under the bar: Chinatown 125 / 2,680 = 4.7%, no prev/.
    const h0 = health.buildHealthSlice(CYCLE, { root });
    ok('no spike → no neighbour, no spike fact, typed null', h0.spikeHood === null && !h0.citizens.some(c => /neighbour/.test(c.why)) && !h0.facts.some(f => /watch bar/.test(f.text)));
    const demoFile = path.join(output, 'beats', 'Neighborhood_Demographics.jsonl');
    const keepDemo = fs.readFileSync(demoFile, 'utf8');
    const rows = keepDemo.trim().split('\n').map(l => JSON.parse(l));
    // Chinatown 170 / 2,680 = 6.3% — over the bar. Two tracked residents on the
    // ledger (POP-90007 already rides via the queue; POP-90032 does not), plus a
    // sports subject and a dead resident who never ride.
    writeJsonl(demoFile, rows.map(r => r.Neighborhood === 'Chinatown' ? Object.assign({}, r, { Sick: '170' }) : r));
    const profiles = K.loadProfiles(root);
    profiles.set('POP-90033', { Name: 'Test Chinatown Neighbour', POPID: 'POP-90033', RoleType: 'Grocer', Neighborhood: 'Chinatown', Status: 'Active' });
    profiles.set('POP-90034', { Name: 'Test Chinatown Third', POPID: 'POP-90034', RoleType: 'Barber', Neighborhood: 'Chinatown', Status: 'Retired' });
    profiles.set('POP-90035', { Name: 'Test Chinatown Pitcher', POPID: 'POP-90035', RoleType: 'Pitcher, Test Team', Neighborhood: 'Chinatown', ClockMode: 'GAME' });
    profiles.set('POP-90036', { Name: 'Test Chinatown Late', POPID: 'POP-90036', RoleType: 'Clerk', Neighborhood: 'Chinatown', Status: 'Deceased' });
    profiles.set('POP-90037', { Name: 'Test Chinatown Bedridden', POPID: 'POP-90037', RoleType: 'Clerk', Neighborhood: 'Chinatown', Status: 'hospitalized' });
    const h1 = health.buildHealthSlice(CYCLE, { root, profiles });
    const nb = h1.citizens.filter(c => /a neighbour to quote, not a patient/.test(c.why));
    ok('spike hood → no bystander picked to quote (pipeline.111)', nb.length === 0);
    ok('a resident already on the record is not doubled', h1.citizens.filter(c => c.popid === 'POP-90007').length === 1 && !nb.some(c => c.popid === 'POP-90007'));
    ok('dead and hospitalized residents never ride', !JSON.stringify(h1).includes('Test Chinatown Late') && !JSON.stringify(h1).includes('Test Chinatown Bedridden'));
    ok('spike fact is the engine share, hood only, no names', h1.facts.some(f => f.text === 'Chinatown: 170 sick of 2,680 residents, 6.3% — at or over the 6% watch bar' && /Neighborhood_Demographics\.jsonl Sick\/Students\+Adults\+Seniors @C103$/.test(f.src)));
    ok('typed on the slice', h1.spikeHood && h1.spikeHood.hood === 'Chinatown' && h1.spikeHood.overBar === true && h1.spikeHood.risen === false && h1.spikeHood.neighbours.length === 0);
    // Fruitvale over the bar (160 / 2,350 = 6.8%) with no tracked resident of the hood in the profiles → the fact rides, nobody is added.
    writeJsonl(demoFile, rows.map(r => r.Neighborhood === 'Fruitvale' ? Object.assign({}, r, { Sick: '160' }) : r));
    const noFruitvale = new Map([...K.loadProfiles(root)].filter(([, p]) => p.Neighborhood !== 'Fruitvale'));
    const h2 = health.buildHealthSlice(CYCLE, { root, profiles: noFruitvale });
    ok('spike hood with no tracked residents → people unchanged, the share rides', h2.spikeHood.hood === 'Fruitvale' && h2.spikeHood.neighbours.length === 0 &&
      h2.citizens.map(c => c.popid).join() === h0.citizens.map(c => c.popid).join() && h2.facts.some(f => /^Fruitvale: 160 sick of 2,350 residents, 6\.8% — at or over the 6% watch bar$/.test(f.text)));
    // Up a quarter on prev/: Rockridge 55 / 2,523 = 2.2% → 70 / 2,523 = 2.8% (×1.27), under the bar, still a spike.
    const prevDir = path.join(output, 'beats', 'prev');
    fs.mkdirSync(prevDir, { recursive: true });
    fs.writeFileSync(path.join(prevDir, 'meta.json'), JSON.stringify({ cycle: CYCLE - 1 }));
    writeJsonl(path.join(prevDir, 'Neighborhood_Demographics.jsonl'), rows.map(r => r.Neighborhood === 'Rockridge' ? Object.assign({}, r, { Sick: '55' }) : r));
    writeJsonl(demoFile, rows.map(r => r.Neighborhood === 'Rockridge' ? Object.assign({}, r, { Sick: '70' }) : r));
    const h3 = health.buildHealthSlice(CYCLE, { root });
    ok('up a quarter on the previous cycle, under the bar → spike with the prior share', h3.spikeHood && h3.spikeHood.hood === 'Rockridge' && h3.spikeHood.overBar === false && h3.spikeHood.risen === true &&
      h3.facts.some(f => f.text.startsWith('Rockridge: 70 sick of 2,523 residents, 2.8% — up from 2.2% at C102') && / vs prev\/$/.test(f.src)));
    ok('no rise neighbours picked (pipeline.111)', h3.spikeHood.neighbours.length === 0);
    fs.rmSync(prevDir, { recursive: true, force: true });
    fs.writeFileSync(demoFile, keepDemo);
  }

  console.log('oaks seats (selena / talia):');
  const sg = arts && require('./buildOaksBeatSlice').buildOaksBeatSlice(CYCLE, { root });
  ok('selena: current-cycle feed row leads with record + streak', sg.facts.some(f => /Record 12-30 · streak L4/.test(f.text)) && sg.facts.some(f => /Oaks fall late again/.test(f.text)));
  ok('selena: raw columns survive (trigger + franchise stability)', sg.facts.some(f => /Trigger: late collapse/.test(f.text)) && sg.facts.some(f => /Franchise stability: stable/.test(f.text)));
  ok('selena: stats line carried', sg.facts.some(f => /Stats \(feed\): Test Oaks Shortstop 2-4, 1 HR/.test(f.text)));
  ok('selena: feed name resolves to the ledger', sg.citizens.some(c => c.popid === 'POP-90050' && /named on the Oaks feed/.test(c.why)));
  ok('selena: empty state without feed rows', require('./buildOaksBeatSlice').buildOaksBeatSlice(CYCLE, { root, beats: { meta: { cycle: CYCLE } } }).empty === true);
  const tf = require('./buildOaksGroundSlice').buildOaksGroundSlice(CYCLE, { root });
  ok('talia: fans + mood lead', /Oaks fans, C103: restless/.test(tf.facts[0].text) && tf.facts.some(f => /Room mood, C103: frustrated/.test(f.text)));
  ok('talia: record is context, not the lead', tf.facts.some(f => /Context: record 12-30 · streak L4/.test(f.text)) && /Jack London/.test(tf.hood));

  console.log('pipeline.73 — athletes on every beat (builder 2026-10-13, "citizens are citizens"):');
  {
    const prof = new Map([['POP-90002', { Name: 'Test Pro Athlete', POPID: 'POP-90002', RoleType: 'Right Fielder, Test Team', EconomicProfileKey: 'SPORTS_OVERRIDE', Neighborhood: 'Downtown', DebtLevel: '7',
      DialState: JSON.stringify({ debtDefault: { l: CYCLE } }) }]]);
    const dp = K.debtPattern(prof, [], CYCLE, 'test');
    ok('an athlete\'s default this Cycle is named, and the athlete is on the over-line count', dp.defaults.some(d => d.popid === 'POP-90002') && dp.overLine === 1, JSON.stringify({ defaults: dp.defaults.map(d => d.popid), overLine: dp.overLine }));
    const pdir = path.join(root, 'output', 'citizen_pages');
    fs.mkdirSync(pdir, { recursive: true });
    fs.writeFileSync(path.join(pdir, 'index.jsonl'), JSON.stringify({ customId: 'cp-POP-90002-c' + CYCLE + '-night', popId: 'POP-90002', cycle: CYCLE, slot: 'night', type: 'reflection', daypart: 'night', createdAt: '2026-01-01T00:00:00Z',
      content: 'The rent on the block went up again and I keep thinking about the neighbors who cannot cover it.' }) + '\n');
    const pulseMod = require('./buildPulseSlice');
    const pl = pulseMod.build(CYCLE, { root });
    fs.rmSync(pdir, { recursive: true, force: true });
    ok('an athlete\'s own page counts in the pulse; no GAME-clock exclusion counter remains', pl.counted.docs === 1 && pl.counted.citizens === 1 && !('game' in pl.counted.excluded), JSON.stringify(pl.counted));
  }

  console.log('trends (celeste):');
  const ct = trends.buildTrendsSlice(CYCLE, { root });
  // pipeline.81: no prev/ here, so sighted-this-cycle stands in for movement; no-citizen rows never ride.
  ok('celeste: a figure sighted this cycle leads, lifetime count is not the rank', /^Test Rising Musician \(Musician\), Arts — on the record this cycle \(7 mentions total\)/.test(ct.facts[0].text), ct.facts[0].text);
  ok('celeste: no-citizen figures leave the slice (template names Rhea cannot verify)', !JSON.stringify(ct).includes('Test Fading Actor') && !JSON.stringify(ct).includes('Test Fresh Poet'));
  ok('celeste: never double-lists', ct.facts.filter(f => /Test New Chef/.test(f.text)).length === 1);
  ok('celeste: no "leads the conversation" and no "engine" in the slice', !/leads the conversation/.test(JSON.stringify(ct)) && !/engine/i.test(ct.approach + ct.story.angle + ct.story.hookLine + JSON.stringify(ct.facts)));
  ok('celeste: ranks by mentions gained vs prev/', (() => {
    const pd = path.join(output, 'beats', 'prev');
    fs.mkdirSync(pd, { recursive: true });
    writeJsonl(path.join(pd, 'Cultural_Ledger.jsonl'), [
      { 'CUL-ID': 'CUL-T1', Name: 'Test Rising Musician', MediaCount: '7', UniverseLinks: 'POP-90001' }, { 'CUL-ID': 'CUL-T6', Name: 'Test Faded Singer', MediaCount: '18' }
    ]);
    fs.writeFileSync(path.join(pd, 'meta.json'), JSON.stringify({ cycle: CYCLE - 1, rows: { Cultural_Ledger: 1 } }));
    const x = trends.buildTrendsSlice(CYCLE, { root });
    // the quiet case: nothing gained since the dump
    writeJsonl(path.join(pd, 'Cultural_Ledger.jsonl'), [
      { 'CUL-ID': 'CUL-T1', Name: 'Test Rising Musician', MediaCount: '7' }, { 'CUL-ID': 'CUL-T3', Name: 'Test New Chef', MediaCount: '1' }, { 'CUL-ID': 'CUL-T6', Name: 'Test Faded Singer', MediaCount: '18' }
    ]);
    const q = trends.buildTrendsSlice(CYCLE, { root });
    fs.rmSync(pd, { recursive: true, force: true });
    // pipeline.111: no code-written label; the mover is the first fact on her record.
    return /^Test New Chef .*gained 1 mention this cycle \(1 total\)/.test(x.facts[0].text) && !x.facts.some(f => /Test Rising Musician/.test(f.text)) &&
      !q.facts.some(f => /gained/.test(f.text));
  })());
  // engine.391 (builder 2026-12-10): the CITIZEN_SCANDAL lead rides on Celeste's record; the citizen joins her people by a unique name
  ok('celeste: this Cycle\'s scandal lead is a fact and its citizen a person; a stale or other hook is not', (() => {
    const hk = path.join(output, 'beats', 'Story_Hook_Deck.jsonl');
    const had = fs.existsSync(hk) ? fs.readFileSync(hk, 'utf8') : null;
    const line = 'Test Seasonal Resident — let a question go by rather than learn how much was known (on the record this week: said they had called when the thought alone had been enough)';
    writeJsonl(hk, [
      { Cycle: String(CYCLE), HookType: 'CITIZEN_SCANDAL', Neighborhood: 'Laurel', HookText: line },
      { Cycle: String(CYCLE - 1), HookType: 'CITIZEN_SCANDAL', Neighborhood: 'Laurel', HookText: 'Test Queue Patient — STALE (on the record this week: x)' },
      { Cycle: String(CYCLE), HookType: 'CITIZEN_SCANDAL', Neighborhood: 'Nowhere', HookText: 'Nobody On The Ledger — kept their coat on (on the record this week: y)' },
      { Cycle: String(CYCLE), HookType: 'CITIZEN_TRANSGRESSION', Neighborhood: 'Laurel', HookText: 'an offense line' }
    ]);
    const x = trends.buildTrendsSlice(CYCLE, { root });
    if (had === null) fs.rmSync(hk); else fs.writeFileSync(hk, had);
    const sc = x.facts.filter(f => /CITIZEN_SCANDAL/.test(f.src));
    const p = x.citizens.find(c => c.popid === 'POP-90004');
    return sc.length === 2 && sc.some(f => f.text === line) && !x.facts.some(f => /STALE|an offense line/.test(f.text)) &&
      !!p && /the talk of the week, C\d+: let a question go by/.test(p.profile) && !x.citizens.some(c => c.popid === 'POP-90007');
  })());
  ok('celeste: no hook deck on disk — no scandal fact, no throw', (() => {
    const hk = path.join(output, 'beats', 'Story_Hook_Deck.jsonl');
    const had = fs.existsSync(hk) ? fs.readFileSync(hk, 'utf8') : null;
    if (had !== null) fs.rmSync(hk);
    const x = trends.buildTrendsSlice(CYCLE, { root });
    if (had !== null) fs.writeFileSync(hk, had);
    return !x.facts.some(f => /CITIZEN_SCANDAL/.test(f.src));
  })());
  ok('celeste: a stale or same-cycle prev/ is not last week (codex 2026-10-16) — no measured gain, never "quiet"', (() => {
    const pd = path.join(output, 'beats', 'prev');
    const run = (vs, rows) => {
      fs.mkdirSync(pd, { recursive: true });
      writeJsonl(path.join(pd, 'Cultural_Ledger.jsonl'), rows);
      fs.writeFileSync(path.join(pd, 'meta.json'), JSON.stringify({ cycle: vs, rows: { Cultural_Ledger: rows.length } }));
      const x = trends.buildTrendsSlice(CYCLE, { root });
      fs.rmSync(pd, { recursive: true, force: true });
      return x;
    };
    const prev = [{ 'CUL-ID': 'CUL-T1', Name: 'Test Rising Musician', MediaCount: '3', UniverseLinks: 'POP-90001' }];
    const measured = x => x.facts.some(f => /gained \d+ mention/.test(f.text)) || /gained \d+ mention/.test(x.story.label);
    const stale = run(CYCLE - 3, prev);   // a skipped dump: C-3 is not the cycle before
    const same = run(CYCLE, prev);        // same-cycle metadata
    const fresh = run(CYCLE - 1, prev);   // the real baseline still measures
    return !measured(stale) && !measured(same) && !/quiet/.test(stale.story.label + same.story.label) && measured(fresh);
  })());
  ok('celeste: a row the valid prev/ merely lacks is unknown movement, not its whole lifetime count', (() => {
    const pd = path.join(output, 'beats', 'prev');
    fs.mkdirSync(pd, { recursive: true });
    writeJsonl(path.join(pd, 'Cultural_Ledger.jsonl'), [{ 'CUL-ID': 'CUL-T1', Name: 'Test Rising Musician', MediaCount: '7', UniverseLinks: 'POP-90001' }]);
    fs.writeFileSync(path.join(pd, 'meta.json'), JSON.stringify({ cycle: CYCLE - 1, rows: { Cultural_Ledger: 1 } }));
    const x = trends.buildTrendsSlice(CYCLE, { root });
    fs.rmSync(pd, { recursive: true, force: true });
    // Test Faded Singer (old row, 18 lifetime, absent from this prev) must not read "gained 18"
    return !x.facts.some(f => /Test Faded Singer.*gained 18/.test(f.text)) && !/Test Faded Singer gained/.test(x.story.label);
  })());
  ok('celeste: universe-linked figure resolves', ct.citizens.some(c => c.popid === 'POP-90001' && /city is talking about them/.test(c.why)));
  ok('celeste: movement needs prev/ (none here → no movement fact)', !ct.facts.some(f => /Movement vs/.test(f.text)) && ct.prewrite.deltas.state === 'NO_PRIOR_CYCLE');
  ok('celeste: movement fact when prev/ exists', (() => {
    const pd = path.join(output, 'beats', 'prev');
    fs.mkdirSync(pd, { recursive: true });
    writeJsonl(path.join(pd, 'Neighborhood_Demographics.jsonl'), [
      { Neighborhood: 'Downtown', Students: '290', Adults: '4950', Seniors: '600' }
    ]);
    fs.writeFileSync(path.join(pd, 'meta.json'), JSON.stringify({ cycle: CYCLE - 1, rows: { Neighborhood_Demographics: 1 } }));
    const x = trends.buildTrendsSlice(CYCLE, { root });
    fs.rmSync(pd, { recursive: true, force: true });
    return x.facts.some(f => /Movement vs C102: Downtown \+60 people/.test(f.text));
  })());
  ok('celeste: no hook, no code-written angle (pipeline.111)', ct.prewrite.hooks.length === 0 && ct.hood === null);
  ok('celeste: CELEBRITY/FAME_WATCH are not hers', !ct.prewrite.hooks.some(h => /gala|gaining attention/.test(h.text)));

  console.log('pipeline.133 — last week across a census method change:');
  {
    const bd = path.join(output, 'beats');
    const pd = path.join(bd, 'prev');
    const censusFile = path.join(bd, 'Care_Justice_Census.jsonl');
    const censusBefore = fs.readFileSync(censusFile, 'utf8');
    const census = censusBefore.split('\n').filter(Boolean).map(l => JSON.parse(l));
    const demoNow = fs.readFileSync(path.join(bd, 'Neighborhood_Demographics.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
    // Last week's table: every count one-tenth-ish of this week's (a restatement), Sick rows giving a sick-share rise.
    const prevDemo = demoNow.map(r => Object.assign({}, r, { Students: String(Math.round(Number(r.Students) / 9)), Adults: String(Math.round(Number(r.Adults) / 9)),
      Seniors: String(Math.round(Number(r.Seniors) / 9)), Unemployed: String(Math.round(Number(r.Unemployed) / 9)), Sick: r.Sick === '' ? '' : String(Math.round(Number(r.Sick) / 12)),
      SchoolQualityIndex: String(Number(r.SchoolQualityIndex) - 1) }));
    const cityRow = census.find(r => r.System === 'hospital' && r.GeographicScope === 'city' && r.IntakeType === 'all' && Number(r.Cycle) === CYCLE);
    // methods: [prev Cycle's, this Cycle's]; null prev → no city row for the prev Cycle (the shared fixture's shape)
    function stage(prevMethod, nowMethod) {
      const rows = census.map(r => Number(r.Cycle) === CYCLE ? Object.assign({}, r, { MethodVersion: nowMethod }) : r);
      if (prevMethod) rows.push(Object.assign({}, cityRow, { Cycle: String(CYCLE - 1), MethodVersion: prevMethod }));
      writeJsonl(censusFile, rows);
      fs.mkdirSync(pd, { recursive: true });
      writeJsonl(path.join(pd, 'Neighborhood_Demographics.jsonl'), prevDemo);
      fs.writeFileSync(path.join(pd, 'meta.json'), JSON.stringify({ cycle: CYCLE - 1, rows: { Neighborhood_Demographics: prevDemo.length } }));
    }
    function buildAll() {
      return {
        health: health.buildHealthSlice(CYCLE, { root }), neighborhood: neighborhood.buildNeighborhoodSlice(CYCLE, { root }),
        trends: trends.buildTrendsSlice(CYCLE, { root }), schools: schools.buildSchoolsSlice(CYCLE, { root })
      };
    }
    const texts = b => [].concat(...Object.values(b).map(x => (x.facts || []).map(f => f.text)));
    const WOW = /vs C102|at C102|since C102|moved vs|Movement vs|Enrollment moved|up from/;
    try {
      stage('cj-2', 'cj-3');
      ok('basis helper: cj-2 prev vs cj-3 now is a change', require('../lib/censusBasis').demographicsBasisChange(bd).changed === true);
      ok('prevTabRows: across the change the prior rows keep every column but the five head-counts', (() => {
        const x = K.prevTabRows(root, 'Neighborhood_Demographics');
        return x.state === 'PRIOR_CYCLE_ON_DISK' && x.vs === CYCLE - 1 && x.rows.length === prevDemo.length &&
          x.rows.every(r => ['Students', 'Adults', 'Seniors', 'Unemployed', 'Sick'].every(c => !(c in r)) && r.Neighborhood && 'SchoolQualityIndex' in r);
      })());
      ok('prevTabRows: another tab is read as before', K.prevTabRows(root, 'Crime_Metrics').state !== 'BASIS_CHANGED');
      const across = buildAll();
      // the school table's own columns are not head-counts: its "(was 7.1 at C102)" still rides; no count may
      const COUNT_WOW = /vs C102|since C102|moved vs|Movement vs|Enrollment moved|up from|students \(was/;
      ok('across the change: no week-over-week head-count on the health, neighborhood, trends or schools slice', !texts(across).some(t => COUNT_WOW.test(t)),
        texts(across).filter(t => COUNT_WOW.test(t)).join(' | ').slice(0, 600));
      ok('across the change: no code word for the change reaches a desk', !JSON.stringify(across).includes('BASIS_CHANGED'));
      ok('across the change: every hood prints its own line on the neighborhood slice, none as moved', ['Rockridge', 'Chinatown', 'Fruitvale', 'Downtown'].every(h =>
        across.neighborhood.facts.some(f => f.text.startsWith(h + ' this cycle: ') && !/moved vs/.test(f.text))),
        across.neighborhood.facts.map(f => f.text).join(' | ').slice(0, 400));
      ok('across the change: the school table still reads against last week', across.schools.facts.some(f => /\(was [\d.]+ at C102\)/.test(f.text)), across.schools.facts.map(f => f.text).join(' | ').slice(0, 300));
      const cityHosp = b => (b.health.facts.find(f => /^Citywide hospital this cycle: /.test(f.text)) || {}).text || '';
      ok('across the change: the citywide hospital line carries admissions and the close — no opening, no exits', /^Citywide hospital this cycle: \d/.test(cityHosp(across)) &&
        !/at the open|left care/.test(cityHosp(across)) && /at the close/.test(cityHosp(across)) &&
        !across.health.facts.some(f => /in care at the open/.test(f.text)), cityHosp(across));
      ok('across the change: the sick table still rides, with no "vs" figure', across.health.facts.some(f => /^Sick residents by neighborhood: Chinatown 125, Fruitvale 110, Rockridge 60/.test(f.text) && !/vs C/.test(f.text)));

      stage('cj-3', 'cj-3');
      const same = buildAll();
      ok('same method both weeks: the citywide hospital line opens with who was already there', /at the open/.test(cityHosp(same)), cityHosp(same));
      ok('same method both weeks: the comparisons print', K.prevTabRows(root, 'Neighborhood_Demographics').state === 'PRIOR_CYCLE_ON_DISK' &&
        same.neighborhood.facts.some(f => /^Downtown this cycle: .* — moved vs C102: /.test(f.text)) && same.schools.facts.some(f => /vs C102/.test(f.text)) &&
        same.trends.facts.some(f => /^Movement vs C102/.test(f.text)));
      // Same-version weeks print what the code without the census test prints: compare against the prev
      // Cycle with no census row at all (the helper cannot read a method → no change claimed).
      stage(null, 'cj-3');
      const unread = buildAll();
      ok('same method both weeks = no method on record: identical facts on all four slices', JSON.stringify(texts(same)) === JSON.stringify(texts(unread)));
      stage('cj-2', 'cj-2');
      ok('cj-2 both weeks: identical facts too', JSON.stringify(texts(buildAll())) === JSON.stringify(texts(unread)));
      stage('cj-2', '');
      ok('a blank method this Cycle is unread, never a change', K.prevTabRows(root, 'Neighborhood_Demographics').state === 'PRIOR_CYCLE_ON_DISK');
    } finally {
      fs.writeFileSync(censusFile, censusBefore);
      fs.rmSync(pd, { recursive: true, force: true });
    }
  }

  console.log('typed packet (LEP/2) per seat:');
  for (const [label, slice, popid] of [['trevor', t, 'POP-00155'], ['lila', h, 'POP-00154'], ['angela', s, 'POP-00156'], ['noah', e, 'POP-00157'], ['graye', f, 'POP-00012'], ['rachel', r, 'POP-00057'], ['kai', k, 'POP-00158'], ['sharon', sh, 'POP-00159'], ['maria', m, 'POP-00013'], ['selena', sg, 'POP-00591'], ['talia', tf, 'POP-00592'], ['celeste', ct, 'POP-00164']]) {
    const pk = v2.buildAnglePacket({ cycle: CYCLE, desk: slice.seat.desk, reporter: { popid, name: slice.seat.name }, story: slice.story, approach: slice.approach, slice, lane: [] });
    const b = pk.task.creativeBrief;
    ok(label + ': brief beat-slice with facts + room', b && b.kind === 'beat-slice' && b.facts.length >= 1 && (['sharon', 'maria', 'kai', 'celeste', 'graye', 'noah', 'trevor', 'lila', 'rachel', 'angela'].includes(label) || !!b.roomIsYours));   // seat-file seats: no room line (pipeline.111)
    ok(label + ': every anchor fact is a known FACT sourced to a file on disk', slice.prewrite.anchorFacts.every(text => pk.known.some(k => k.text === text && /^output\//.test(k.src))));
    ok(label + ': candidates = the slice\'s people', pk.exposure.candidates.length === slice.citizens.length && pk.exposure.candidates.every(c => slice.citizens.some(p => p.popid === c.pop)));
  }

  console.log('assignment + fail loud:');
  const en = transit.enrichAssignment({ desk: 'civic', persona: 'trevor-shimizu', name: 'Trevor Shimizu' }, CYCLE, root);
  ok('enrichAssignment attaches the slice', en.beatSlice === true && en.beatSeat === 'trevor-shimizu' && en.story.kind === 'beat-transit');
  ok('isSeat by name and slug', transit.isTransitSeat({ name: 'Trevor Shimizu' }) && faith.isFaithSeat({ persona: 'elliot-graye' }) && !faith.isFaithSeat({ persona: 'kai-marston' }));
  const other = { desk: 'sports', persona: 'p-slayer' };
  ok('other seats untouched', transit.enrichAssignment(other, CYCLE, root) === other);
  const bare = fs.mkdtempSync(path.join(os.tmpdir(), 'godworld-beat-slices-bare-'));
  try {
    let msg = null; try { health.buildHealthSlice(CYCLE, { root: bare }); } catch (x) { msg = x.message; }
    ok('missing dump throws naming dumpBeatTabs', !!msg && /beat dump missing/.test(msg) && /dumpBeatTabs\.js 103/.test(msg));
    msg = null; try { environment.buildEnvironmentSlice(CYCLE + 5, { root }); } catch (x) { msg = x.message; }
    ok('stale dump throws naming both cycles', !!msg && /C103/.test(msg) && /C108/.test(msg));
    msg = null; try { safety.enrichAssignment({ desk: 'civic', persona: 'rachel-torres' }, CYCLE + 5, root); } catch (x) { msg = x.message; }
    ok('enrichAssignment does not swallow', !!msg && /beat dump/.test(msg));
  } finally { fs.rmSync(bare, { recursive: true, force: true }); }
  const paths = transit.writeTransitSlice(CYCLE, t, root);
  ok('artifacts written per journalist', fs.existsSync(paths.json) && /trevor-shimizu\.md$/.test(paths.md) && /transit_slice_c103\.json$/.test(paths.json));
  ok('cached load served', transit.loadTransitSlice(CYCLE, root).story.label === t.story.label);
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}

// Sports row delivery (2026-09-19): which writers received each feed row.
{
  const dr = fs.mkdtempSync(path.join(os.tmpdir(), 'godworld-row-delivery-'));
  const out = (rel, text) => { const f = path.join(dr, 'output', rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
  out('beats/Oakland_Sports_Feed.jsonl', [
    { Cycle: 404, TeamsUsed: "A's", EventType: 'game-result', StoryAngle: 'Synthetic walk-off in the ninth inning tonight' },
    { Cycle: 404, TeamsUsed: 'Oaks', EventType: 'player-feature', Notes: 'Synthetic community clinic at a rec center' },
    { Cycle: 403, TeamsUsed: "A's", EventType: 'game-result', StoryAngle: 'Synthetic older row from the prior cycle' },
  ].map(r => JSON.stringify(r)).join('\n'));
  out('slices/c404/p-slayer.md', 'LEAD: Synthetic walk-off in the ninth inning tonight\n');
  out('cron-compare/simon_slice_c404.json', JSON.stringify({ lead: { angle: 'Synthetic walk-off in the ninth\ninning tonight' } }));
  out('world_summary_c404.md', 'Synthetic community clinic at a rec center');
  const rep = require('./sportsSubstrate').feedRowDelivery(404, { root: dr });
  ok('row delivery: only the Cycle\'s rows', rep.rows.length === 2);
  ok('row delivery: slice md + decoded slice json both count', JSON.stringify(rep.rows[0].writers) === JSON.stringify(['P Slayer', 'Simon Leary']));
  ok('row delivery: summary-only row is STRANDED', rep.rows[1].stranded === true && rep.rows[1].shared.indexOf('world summary') >= 0 && rep.stranded === 1);
  fs.rmSync(dr, { recursive: true, force: true });
}

// pipeline.121 (builder 2026-11-29 "go"): Farrah's week is read desk by desk, not alphabetically (C117 lost every sports piece)
{
  const os = require('os'), fsx = require('fs'), px = require('path');
  const root = fsx.mkdtempSync(px.join(os.tmpdir(), 'opinion-rr-'));
  const dir = px.join(root, 'output', 'cron-compare', 'staged'); fsx.mkdirSync(dir, { recursive: true });
  const put = (desk, i) => fsx.writeFileSync(px.join(dir, desk + '_c999_seat-' + i + '_packet-v2_x.staged.md'), '# TEST-ONLY ' + desk + ' ' + i + '\n\n' + 'A long enough opening paragraph for the reader to take it as the piece, TEST-ONLY. '.repeat(2));
  for (let i = 0; i < 18; i++) put('civic', i);
  for (let i = 0; i < 3; i++) put('sports', i);
  put('wire', 0);
  const got = require('./buildOpinionSlice').publishedThisCycle(root, 999);
  const desks = d => got.filter(x => x.file.startsWith(d + '_')).length;
  ok('opinion: 20 pieces, sports and wire keep their place behind 18 civic', got.length === 20 && desks('sports') === 3 && desks('wire') === 1);
  fsx.rmSync(root, { recursive: true, force: true });
}

// pipeline.131 Cut 6 owed pins (agy reviews 2026-12-08): each desk's builder called directly on its own temp root.
{
  const fsx2 = require('fs');
  const r6 = fsx2.mkdtempSync(path.join(os.tmpdir(), 'godworld-cut6-pins-'));
  const b6 = path.join(r6, 'output', 'beats'); const p6 = path.join(b6, 'prev');
  fsx2.mkdirSync(p6, { recursive: true });
  const prof6 = new Map([['POP-91001', { POPID: 'POP-91001', Name: 'Pin Diner', RoleType: 'Cook', Neighborhood: 'Downtown', Status: 'Active' }],
    ['POP-91002', { POPID: 'POP-91002', Name: 'Pin Crowd', RoleType: 'Clerk', Neighborhood: 'Downtown', Status: 'Active' }]]);
  // safety: only last cycle's dump is a baseline; clearance compared on the rounded percent
  const crime = (inc, resp, clr) => ({ Neighborhood: 'Fruitvale', IncidentCount: String(inc + 5), ResponseTimeAvg: String(resp), ClearanceRate: String(clr / 2), PropertyCrimeIndex: '40', ViolentCrimeIndex: '30', PressureRatio: '1.1',
    ReportedIncidents: String(inc), ReportingRate: '0.6', ReportedClearance: String(clr) });   // engine.399: readers print the reported pair
  const sbeats = { Crime_Metrics: [crime(6, 9.7, 0.224)] };
  writeJsonl(path.join(p6, 'Crime_Metrics.jsonl'), [crime(7, 10.5, 0.221)]);
  fsx2.writeFileSync(path.join(p6, 'meta.json'), JSON.stringify({ cycle: CYCLE - 1 }));
  const sa = safety.SEAT.build(CYCLE, { root: r6, beats: sbeats, profiles: prof6 });
  const fr = (sa.facts.find(f => /^Fruitvale:/.test(f.text)) || {}).text || '';
  ok('safety: response says where it was last cycle', /response 9\.7 min \(was 10\.5\)/.test(fr));
  ok('safety: clearance 22% vs 22% prints no "was" (rounded compare)', /clearance 22%/.test(fr) && !/clearance 22% \(was/.test(fr));
  ok('safety: every hood carries its pressure', /pressure 1\.1× the city median/.test(fr));
  fsx2.writeFileSync(path.join(p6, 'meta.json'), JSON.stringify({ cycle: CYCLE - 3 }));
  const sn = safety.SEAT.build(CYCLE, { root: r6, beats: sbeats, profiles: prof6 });
  ok('safety: a dump from another Cycle is no baseline (no "was", no delta)', !sn.facts.some(f => /\(was |vs C/.test(f.text)));
  // engine.399: the switch week — last Cycle's dump predates the reported columns, so no incident delta and no clearance "was"
  writeJsonl(path.join(p6, 'Crime_Metrics.jsonl'), [{ Neighborhood: 'Fruitvale', IncidentCount: '12', ResponseTimeAvg: '10.5', ClearanceRate: '0.1', PropertyCrimeIndex: '40', ViolentCrimeIndex: '30' }]);
  fsx2.writeFileSync(path.join(p6, 'meta.json'), JSON.stringify({ cycle: CYCLE - 1 }));
  const sw = safety.SEAT.build(CYCLE, { root: r6, beats: sbeats, profiles: prof6 });
  const swf = (sw.facts.find(f => /^Fruitvale:/.test(f.text)) || {}).text || '';
  ok('safety (engine.399): the switch week prints no incident delta and no clearance "was"; the response still compares',
    /^Fruitvale: 6 incidents, response 9\.7 min \(was 10\.5\), clearance 22%,/.test(swf), swf);
  ok('safety (engine.399): no reader line carries the engine\'s count or rate', !/\b11 incidents|\b12 incidents|clearance 11%/.test(JSON.stringify(sw.facts)));
  // engine.399: before the engine writes the columns, the slice reads as it always has (readers land with the engine push)
  const pre = safety.SEAT.build(CYCLE, { root: r6, beats: { Crime_Metrics: [{ Neighborhood: 'Fruitvale', IncidentCount: '12', ResponseTimeAvg: '9.7', ClearanceRate: '0.1', PropertyCrimeIndex: '40', ViolentCrimeIndex: '30' }] }, profiles: prof6 });
  const pref = (pre.facts.find(f => /^Fruitvale:/.test(f.text)) || {}).text || '';
  ok('safety (engine.399): a dump from before the columns prints the count and rate as before, with last week\'s delta on the same basis',
    /^Fruitvale: 12 incidents \(\+0 vs C\d+\), response 9\.7 min \(was 10\.5\), clearance 10%,/.test(pref), pref);
  // lifestyle: a night out in a named room outranks a crowd mood
  fsx2.writeFileSync(path.join(r6, 'output', 'world_summary_c' + CYCLE + '.md'), '# World Summary\n');
  const ev = (pop, kind, text) => ({ POPID: pop, Cycle: String(CYCLE), EventTag: 'X|source:prevEvening|evening:' + kind, EventText: text, Neighborhood: 'Downtown' });
  const la = lifestyle.SEAT.build(CYCLE, { root: r6, beats: { LifeHistory_Log: [ev('POP-91002', 'crowd', 'joined the crowd downtown'), ev('POP-91001', 'nightOut', 'spent last night at Pin Tavern')] }, profiles: prof6 });
  ok('lifestyle: nightOut ranks ahead of crowd', la.citizens.length === 2 && la.citizens[0].popid === 'POP-91001');
  // liaison: residents planning to leave print even with no Neighborhood_Map row
  const prof7 = new Map([['POP-91003', { POPID: 'POP-91003', Name: 'Pin Leaver', Neighborhood: 'Downtown', Status: 'Active', MigrationIntent: 'planning-to-leave' }]]);
  const na = neighborhood.SEAT.build(CYCLE, { root: r6, beats: { Community_Programs: [], Neighborhood_Demographics: [], LifeHistory_Log: [], Neighborhood_Map: [] }, profiles: prof7 });
  ok('liaison: leaving names print without a map row', na.facts.some(f => f.text === 'Downtown — planning to leave: Pin Leaver'));
  ok('liaison: an empty map says so in the note', /no Neighborhood_Map rows/.test(na.prewrite.note || ''));
  // builder 2026-12-08 (grok fold #2): on a growing block the pressure is said to be growth's strain; not on decay
  const mapRow = (hood, p, traj) => ({ Neighborhood: hood, Cycle: String(CYCLE), HousingPressure: String(p), NeighborhoodTrajectory: traj });
  const nm = neighborhood.SEAT.build(CYCLE, { root: r6, beats: { Community_Programs: [], Neighborhood_Demographics: [], LifeHistory_Log: [], Neighborhood_Map: [mapRow('Pin Up', 9, 'growth'), mapRow('Pin Down', 4, 'decay')] }, profiles: prof7 });
  ok('liaison: a growing block says growth raises the pressure number', nm.facts.some(f => f.text === 'Pin Up — housing demand 9 (a growing block — growth raises this number); heading: growth'));
  ok('liaison: a decaying block does not', nm.facts.some(f => f.text === 'Pin Down — housing demand 4; heading: decay'));
  fsx2.rmSync(r6, { recursive: true, force: true });
}

// pipeline.131 Cut 6 owed pins, second batch: trends (watched parse, net movement) and the weather lookbehind —
// both builders read the world summary, so each gets its own temp root with an empty one.
{
  const fsx3 = require('fs');
  const r7 = fsx3.mkdtempSync(path.join(os.tmpdir(), 'godworld-cut6-pins2-'));
  const p7 = path.join(r7, 'output', 'beats', 'prev');
  fsx3.mkdirSync(p7, { recursive: true });
  fsx3.writeFileSync(path.join(r7, 'output', 'world_summary_c' + CYCLE + '.md'), '# World Summary\n');
  const prof8 = new Map(['POP-92001', 'POP-92002', 'POP-92003'].map((id, i) => [id, { POPID: id, Name: 'Pin Viewer ' + (i + 1), RoleType: 'Clerk', Neighborhood: 'Downtown', Status: 'Active' }]));
  const lh = (pop, tag, text) => ({ POPID: pop, Cycle: String(CYCLE), EventTag: 'X|source:prevEvening|' + tag, EventText: text, Neighborhood: 'Downtown' });
  // trends: who watched what — distinct citizens per title; a line with no POPID is not counted
  const demo = (hood, a, s, e) => ({ Neighborhood: hood, Adults: String(a), Students: String(s), Seniors: String(e) });
  writeJsonl(path.join(p7, 'Neighborhood_Demographics.jsonl'), [demo('Pin Heights', 100, 10, 15), demo('Pin Flats', 50, 20, 5)]);
  fsx3.writeFileSync(path.join(p7, 'meta.json'), JSON.stringify({ cycle: CYCLE - 1 }));
  // engine.387 Task 10 (b): titles come from the slate the engine carried for that night (carry_forward_c{N-1}.json)
  const carry = (dir, cyc, ev) => fsx3.writeFileSync(path.join(dir, 'output', 'carry_forward_c' + cyc + '.json'), JSON.stringify({ PREV_EVENING_JSON: { json: JSON.stringify(Object.assign({ cycle: cyc }, ev)) } }));
  carry(r7, CYCLE - 1, { tv: ['Pin Show', 'UNDOCKED'], movies: [], sportsBroadcast: 'Pin Game' });
  const tb = trends.SEAT.build(CYCLE, { root: r7, profiles: prof8, beats: {
    Cultural_Ledger: [],
    Neighborhood_Demographics: [demo('Pin Heights', 100, 10, 20), demo('Pin Flats', 53, 17, 5)],
    LifeHistory_Log: [
      lh('POP-92001', 'evening:watched', 'stayed in and watched Pin Show last night'),
      lh('POP-92001', 'evening:watched', 'watched Pin Show last night again'),
      lh('POP-92002', 'evening:watched', 'watched Pin Show last night'),
      lh('POP-92003', 'evening:watchedSports', 'had Pin Game on last night'),
      lh('', 'evening:watched', 'watched Pin Show last night')] } });
  const wf = (tb.facts.find(f => /^Who watched what/.test(f.text)) || {}).text || '';
  ok('trends: watched parse counts distinct citizens per title, both phrasings', wf === 'Who watched what, the night before C' + CYCLE + ': Pin Show 2, Pin Game 1 (citizens\' own evening lines)');
  ok('trends: one watcher per title on her list', tb.citizens.some(c => c.popid === 'POP-92001') && tb.citizens.some(c => c.popid === 'POP-92003') && !tb.citizens.some(c => c.popid === 'POP-92002'));
  // engine.387 Task 10 (b): a mood line naming a carried title counts (the Cut 6 phrasing regex missed it); UNDOCKED counts
  // when carried; a title the engine did not carry that night does not; no snapshot for that night, no tally.
  const tbm = () => trends.SEAT.build(CYCLE, { root: r7, profiles: prof8, beats: { Cultural_Ledger: [], Neighborhood_Demographics: [demo('Pin Heights', 100, 10, 15)],
    LifeHistory_Log: [
      lh('POP-92001', 'evening:watched|nightmood:cozy', 'stayed wrapped up on the couch with Pin Show and a mug until the eyelids went heavy last night'),
      lh('POP-92002', 'evening:watched', 'argued with the screen through UNDOCKED last night'),
      lh('POP-92003', 'evening:watched', 'watched Not Carried last night')] } });
  const wm = (tbm().facts.find(f => /^Who watched what/.test(f.text)) || {}).text || '';
  ok('trends (engine.387): a $SHOW mood line and UNDOCKED count; an uncarried title does not', wm === 'Who watched what, the night before C' + CYCLE + ': Pin Show 1, UNDOCKED 1 (citizens\' own evening lines)');
  // agy F2: a title matches as whole words, case kept
  carry(r7, CYCLE - 1, { tv: ['Art'], movies: ['Last Night'], sportsBroadcast: '' });
  const wb = (trends.SEAT.build(CYCLE, { root: r7, profiles: prof8, beats: { Cultural_Ledger: [], Neighborhood_Demographics: [demo('Pin Heights', 100, 10, 15)],
    LifeHistory_Log: [lh('POP-92001', 'evening:watched', 'watched Artful Hands last night'), lh('POP-92002', 'evening:watched', 'stayed in last night'),
      lh('POP-92003', 'evening:watched', 'put Art on and dozed off last night')] } }).facts || []).find(f => /^Who watched what/.test(f.text));
  ok('trends (agy F2): whole-word, case-kept titles', !!wb && wb.text === 'Who watched what, the night before C' + CYCLE + ': Art 1 (citizens\' own evening lines)');
  fsx3.rmSync(path.join(r7, 'output', 'carry_forward_c' + (CYCLE - 1) + '.json'));
  ok('trends (engine.387): no snapshot for that night, no tally', !(tbm().facts || []).some(f => /^Who watched what/.test(f.text)));
  carry(r7, CYCLE - 2, { tv: ['Pin Show'] });   // a snapshot of another Cycle is not that night's
  fsx3.renameSync(path.join(r7, 'output', 'carry_forward_c' + (CYCLE - 2) + '.json'), path.join(r7, 'output', 'carry_forward_c' + (CYCLE - 1) + '.json'));
  ok('trends (engine.387): a snapshot holding another Cycle is not used', !(tbm().facts || []).some(f => /^Who watched what/.test(f.text)));
  const mv = (tb.facts.find(f => /^Movement vs C/.test(f.text)) || {}).text || '';
  ok('trends: seniors count in movement', mv === 'Movement vs C' + (CYCLE - 1) + ': Pin Heights +5 people');
  ok('trends: offsetting shifts (net 0) are not a mover', !/Pin Flats/.test(mv));
  // environment: "like weather" is a simile, not weather; "the evening cool" and "looked cold" are weather
  const eb = environment.SEAT.build(CYCLE, { root: r7, profiles: prof8, beats: {
    Cycle_Weather: [{ CycleID: String(CYCLE), Type: 'clear', Temp: '64' }],
    LifeHistory_Log: [
      lh('POP-92001', 'x', 'took a walk in the evening cool along the lake'),
      lh('POP-92002', 'x', 'felt the mood shift like weather at the office'),
      lh('POP-92003', 'x', 'the street looked cold under the lamps')] } });
  ok('environment: "the evening cool" and "looked cold" are weather lines', eb.citizens.some(c => c.popid === 'POP-92001') && eb.citizens.some(c => c.popid === 'POP-92003'));
  ok('environment: a "like weather" simile is not', !eb.citizens.some(c => c.popid === 'POP-92002'));
  // engine.374: the weather by neighborhood rides as the record — every hood row this cycle and its last cycles, zone-ordered
  ok('environment: no Neighborhood_Weather rows (tab not yet written) → no hood facts, the city record as before',
    !eb.facts.some(f => /Neighborhood_Weather/.test(f.src)) && eb.facts[0].text.startsWith('This cycle: clear, 64°F'));
  const nw = (c, hood, zone, type, temp, vis, streak, st) => ({ CycleID: String(c), Neighborhood: hood, WeatherZone: zone, Type: type, Temp: String(temp), Visibility: String(vis), Streak: String(streak), StreakType: st, Front: 'CLEAR' });
  const ehw = environment.SEAT.build(CYCLE, { root: r7, profiles: prof8, beats: {
    Cycle_Weather: [{ CycleID: String(CYCLE), Type: 'clear', Temp: '64' }],
    LifeHistory_Log: [],
    Neighborhood_Weather: [
      nw(CYCLE - 2, 'West Oakland', 'bay-fog', 'clear', 60, 10, 1, 'clear'),
      nw(CYCLE - 1, 'West Oakland', 'bay-fog', 'fog', 55, 3, 1, 'fog'),
      nw(CYCLE, 'West Oakland', 'bay-fog', 'fog', 56, 3, 2, 'fog'),
      nw(CYCLE - 1, 'Fruitvale', 'inland', 'clear', 66, 10, 3, 'clear'),
      nw(CYCLE, 'Fruitvale', 'inland', 'clear', 68, 10, 4, 'clear'),
      nw(CYCLE - 9, 'Fruitvale', 'inland', 'rain', 50, 6, 1, 'rain')] } });
  const hf = ehw.facts.filter(f => /Neighborhood_Weather/.test(f.src)).map(f => f.text);
  ok('environment: this cycle, one fact per hood, zone order, visibility only under 10, streak when over 1',
    hf[0] === 'C' + CYCLE + ' West Oakland (bay-fog): fog 56°F, visibility 3, 2 cycles of fog' && hf[1] === 'C' + CYCLE + ' Fruitvale (inland): clear 68°F, 4 cycles of clear');
  ok('environment: each hood\'s last cycles inside the seven-cycle window, oldest first',
    hf.includes('West Oakland last 2 cycles: C' + (CYCLE - 2) + ' clear 60°F, C' + (CYCLE - 1) + ' fog 55°F, visibility 3') && hf.includes('Fruitvale last 1 cycle: C' + (CYCLE - 1) + ' clear 66°F'));
  ok('environment: the hood rows carry no angle, hook or comparison wording', ehw.prewrite.hooks.length === 0 && !hf.some(t => /while|than|unlike|warmer|cooler|story|angle/i.test(t)));
  ok('environment: the hood rows ride the slice\'s extra for the run', Array.isArray(ehw.hoods) && ehw.hoods.length === 2 && !!ehw.hoodRecent['West Oakland']);
  fsx3.rmSync(r7, { recursive: true, force: true });
}

// pipeline.131 Cut 6 (N9): the mayor's two passes are told apart; an office holder on the list carries their decisions.
{
  const fsx4 = require('fs');
  const r8 = fsx4.mkdtempSync(path.join(os.tmpdir(), 'godworld-cut6-n9-'));
  const cv = path.join(r8, 'output', 'civic-voice'); fsx4.mkdirSync(cv, { recursive: true });
  const stmt = (speaker, office, decisions) => fsx4.writeFileSync(path.join(cv, office + '_c' + CYCLE + '.json'),
    JSON.stringify({ office, cycle: CYCLE, speaker, statements: decisions.map((d, i) => ({ statementId: 'S-' + office + '-' + i, topic: d[0], initiative: null, decision: d[1] })) }));
  stmt('Pin Mayor', 'mayor_open', [['the pin agenda', 'Hold the pin item for a hearing.']]);
  stmt('Pin Mayor', 'mayor_gavel', [['the pin agenda', 'Approve the pin item.']]);
  stmt('Dr. Pin Member', 'council_d1', [['pin repairs', 'Ask for a report.'], ['pin parks', 'Fund the cleanup.'], ['pin repairs', 'Second ask.']]);   // agy 6c F3: an honorific the ledger's Holder lacks
  const offices = [{ OfficeId: 'MAYOR-01', Title: 'Mayor', Holder: 'Pin Mayor', PopId: 'POP-93001' }, { OfficeId: 'D1', Title: 'Council D1', Holder: 'Pin Member', PopId: 'POP-93002' }];
  const prof9 = new Map([['POP-93002', { POPID: 'POP-93002', Name: 'Pin Member', RoleType: 'Councilmember', Neighborhood: 'Downtown', Status: 'Active' }],
    ['POP-93003', { POPID: 'POP-93003', Name: 'Pin Resident', RoleType: 'Clerk', Neighborhood: 'Downtown', Status: 'Active' }]]);
  const civ = pop => ({ POPID: pop, Cycle: String(CYCLE), EventTag: 'Civic', EventText: 'saw the sign-up sheet', Neighborhood: 'Downtown' });
  const ob = require('./buildOpinionSlice').SEAT.build(CYCLE, { root: r8, profiles: prof9,
    beats: { Initiative_Tracker: [], Civic_Office_Ledger: offices, LifeHistory_Log: [civ('POP-93002'), civ('POP-93003')], Story_Hook_Deck: [] } });
  ok('opinion: the opening agenda says so', ob.facts.some(f => f.text === 'Pin Mayor (Mayor), on the opening agenda before the hearings, decided on the pin agenda: Hold the pin item for a hearing.'));
  ok('opinion: the gavel says so', ob.facts.some(f => f.text === 'Pin Mayor (Mayor), at the gavel after the hearings, decided on the pin agenda: Approve the pin item.'));
  ok('opinion: a council decision carries no stage; the honorific still finds the office', ob.facts.some(f => f.text === 'Dr. Pin Member (Council D1) decided on pin parks: Fund the cleanup.'));
  const mem = ob.citizens.find(c => c.popid === 'POP-93002'), res = ob.citizens.find(c => c.popid === 'POP-93003');
  ok('opinion: an office holder carries their decision count before their life line (packets clip at 300)', mem && / — in office this cycle: 3 decisions, each on the record under their name — C\d+ in Downtown: saw the sign-up sheet$/.test(mem.profile) && mem.profile.indexOf('in office') < 120);
  ok('opinion: a resident carries none', res && !/in office this cycle/.test(res.profile));
  fsx4.rmSync(r8, { recursive: true, force: true });
}

// pipeline.131 Cut 6 (N3): lifestyle reads the engine's evening snapshot of this Cycle — and only this Cycle's.
{
  const fsx5 = require('fs');
  const r9 = fsx5.mkdtempSync(path.join(os.tmpdir(), 'godworld-cut6-n3-'));
  fsx5.mkdirSync(path.join(r9, 'output'), { recursive: true });
  fsx5.writeFileSync(path.join(r9, 'output', 'world_summary_c' + CYCLE + '.md'), '# World Summary\n');
  const snap = c => fsx5.writeFileSync(path.join(r9, 'output', 'carry_forward_c' + CYCLE + '.json'), JSON.stringify({ PREV_EVENING_JSON: { cycle: String(c), json: JSON.stringify({
    cycle: c, topCrowds: { 'Pin Square': 9, 'Pin Row': 0 }, eveningSafety: 'tense', eveningTraffic: 'gridlock', foodTrend: 'pin trend',
    famousSeen: [{ name: 'Pin Star', neighborhood: 'Downtown', venue: 'Pin Hall' }, { name: 'No Venue', neighborhood: 'Downtown', venue: '' }] }) } }));
  const lb = () => lifestyle.SEAT.build(CYCLE, { root: r9, beats: { LifeHistory_Log: [{ POPID: 'POP-94001', Cycle: String(CYCLE), EventTag: 'X|source:prevEvening|evening:nightOut', EventText: 'out at Pin Hall', Neighborhood: 'Downtown' }] },
    profiles: new Map([['POP-94001', { POPID: 'POP-94001', Name: 'Pin Out', RoleType: 'Clerk', Neighborhood: 'Downtown', Status: 'Active' }]]) });
  snap(CYCLE);
  const t = lb().facts.map(f => f.text);
  ok('lifestyle: crowd score by hood, zero dropped', t.includes('Evening crowds C' + CYCLE + ' (crowd score by neighborhood): Pin Square 9'));
  ok('lifestyle: evening safety and traffic', t.includes('The evening C' + CYCLE + ': evening safety tense; evening traffic gridlock'));
  ok('lifestyle: the famous with a venue, not without', t.includes('Where the famous were seen C' + CYCLE + ': Pin Star at Pin Hall (Downtown)'));
  ok('lifestyle: the food trend is not repeated from the snapshot', !t.some(x => /pin trend/.test(x)));
  snap(CYCLE - 1);
  ok('lifestyle: another Cycle\'s snapshot adds nothing', !lb().facts.some(f => /PREV_EVENING_JSON/.test(f.src)));
  // builder 2026-12-08: Oaks / A's game nights and the UNDOCKED night land as facts (her angle, none written)
  const feedRow = (team, type, notes) => ({ Cycle: String(CYCLE), TeamsUsed: team, EventType: type, Notes: notes, FanSentiment: 'excited' });
  const und = (pop, kind, hood) => ({ POPID: pop, Cycle: String(CYCLE), EventTag: 'Undocked-Audience|source:undocked|ecl:kind:' + kind, EventText: 'at the bar for the show', Neighborhood: hood });
  const gb = lifestyle.SEAT.build(CYCLE, { root: r9, profiles: new Map(), beats: {
    Oakland_Sports_Feed: [feedRow('Oaks', 'game-result', 'The Oaks beat Pin City at home, 101 - 99. More detail follows.'), feedRow("A's", 'game-result', "The A's won 3-2 in ten."),
      feedRow("A's", 'trade-recap', 'A trade happened.'), feedRow('NBA', 'game-result', 'Another league game.')],
    LifeHistory_Log: [und('POP-94101', 'wager', 'Pin Row'), und('POP-94102', 'argue', 'Pin Row'), und('POP-94102', 'argue', 'Pin Square')] } });
  const gt = gb.facts.map(f => f.text);
  ok('lifestyle: an Oaks game night lands, first sentence + fans', gt.includes('Game night C' + CYCLE + ' (Oaks): The Oaks beat Pin City at home, 101 - 99. Fans: excited.'));
  ok("lifestyle: an A's game night lands; a trade and another league's game do not", gt.includes("Game night C" + CYCLE + " (A's): The A's won 3-2 in ten. Fans: excited.") && !gt.some(x => /trade happened|Another league/.test(x)));
  ok('lifestyle: the UNDOCKED night — lines, distinct citizens, where, doing', gt.includes('UNDOCKED night C' + CYCLE + ': 3 lines from 2 citizens — lines by neighborhood: Pin Row 2, Pin Square 1; lines by kind: 2 argue, 1 wager'));
  fsx5.rmSync(r9, { recursive: true, force: true });
}

// engine.387 Task 10 (a, c, d): Sharon ranks the night's mood lines and this Cycle's game-night lines; Mason counts who came
// into each food business the night before by PlaceId, with that night's game-week mark; Kai gets an art-scene night.
{
  const fsx9 = require('fs');
  const food = require('./buildFoodSlice');
  const r9 = fsx9.mkdtempSync(path.join(os.tmpdir(), 'godworld-e387-readers-'));
  fsx9.mkdirSync(path.join(r9, 'output', 'beats', 'prev'), { recursive: true });
  fsx9.writeFileSync(path.join(r9, 'output', 'world_summary_c' + CYCLE + '.md'), '# World Summary\n');
  const ids = ['POP-93001', 'POP-93002', 'POP-93003', 'POP-93004', 'POP-93005', 'POP-93006'];
  const prof9 = new Map(ids.map((id, i) => [id, { POPID: id, Name: 'Pin Night ' + (i + 1), RoleType: 'Clerk', Neighborhood: 'Uptown', Status: 'Active' }]));
  const lh = (pop, tag, text, place) => ({ POPID: pop, Cycle: String(CYCLE), EventTag: 'X|' + tag, EventText: text, Neighborhood: 'Uptown', PlaceId: place || '' });
  const carry = ev => fsx9.writeFileSync(path.join(r9, 'output', 'carry_forward_c' + (CYCLE - 1) + '.json'), JSON.stringify({ PREV_EVENING_JSON: { json: JSON.stringify(Object.assign({ cycle: CYCLE - 1 }, ev)) } }));

  // (a) rank: nightOut, cityEvent, vibe, gameNight, crowd
  const sh = lifestyle.SEAT.build(CYCLE, { root: r9, profiles: prof9, beats: { LifeHistory_Log: [
    lh('POP-93001', 'source:prevEvening|evening:crowd', 'joined the crowd uptown last night'),
    lh('POP-93002', 'source:sports|gameNight|club:Oaks', 'yelled at the Oaks broadcast all night'),
    lh('POP-93003', 'source:prevEvening|evening:vibe|nightmood:quiet', 'heard nothing but one late bus last night'),
    lh('POP-93004', 'source:prevEvening|evening:cityEvent', 'stopped by the Pin Block Party last night'),
    lh('POP-93005', 'source:prevEvening|evening:nightOut', 'spent last night at Pin Tavern')] } });
  ok('sharon (engine.387): nightOut, cityEvent, vibe, gameNight, crowd in that order',
    sh.citizens.map(c => c.popid).join(',') === 'POP-93005,POP-93004,POP-93003,POP-93002,POP-93001');
  ok('sharon (engine.387): a game-night line is labelled this Cycle\'s game night', JSON.stringify(sh.citizens.find(c => c.popid === 'POP-93002')).includes('game night C' + CYCLE + ': yelled'));

  // agy F1: 40 city-buzz lines ranked above them do not starve the mood and game-night lines; one line per citizen, best kept
  const many = Array.from({ length: 40 }, (_, i) => 'POP-94' + String(i).padStart(3, '0'));
  const profMany = new Map(prof9);
  for (const id of many) profMany.set(id, { POPID: id, Name: 'Pin Buzz ' + id, RoleType: 'Clerk', Neighborhood: 'Uptown', Status: 'Active' });
  const shc = lifestyle.SEAT.build(CYCLE, { root: r9, profiles: profMany, beats: { LifeHistory_Log: many.map(id => lh(id, 'source:prevEvening|evening:nightlife', 'still feeling the energy from last night\'s city buzz'))
    .concat([lh('POP-93003', 'source:prevEvening|evening:vibe|nightmood:quiet', 'heard nothing but one late bus last night'),
      lh('POP-93002', 'source:sports|gameNight|club:Oaks', 'yelled at the Oaks broadcast all night'),
      lh('POP-93005', 'source:prevEvening|evening:crowd', 'joined the crowd uptown last night'),
      lh('POP-93005', 'source:prevEvening|evening:nightOut', 'spent last night at Pin Tavern')]) } });
  const shIds = shc.citizens.map(c => c.popid);
  ok('sharon (agy F1): mood and game-night citizens reach the list past 40 higher-ranked lines', shIds.includes('POP-93003') && shIds.includes('POP-93002'));
  ok('sharon (agy F1): a night out in a named room still leads', shIds[0] === 'POP-93005');
  ok('sharon (agy F1): a citizen keeps their best line only', JSON.stringify(shc.citizens.find(c => c.popid === 'POP-93005')).includes('Pin Tavern') && !JSON.stringify(shc.citizens).includes('joined the crowd uptown'));

  // (c) Mason: distinct citizens by PlaceId, diners apart from a night out, the game-week mark from that night
  carry({ restaurants: [{ name: 'Pin Kitchen', neighborhood: 'Uptown', bizId: 'BIZ-93001', gameWeek: true }], nightSpots: [{ name: 'Pin Tavern', neighborhood: 'Uptown', bizId: 'BIZ-93002' }] });
  const biz = (id, name, sector) => ({ BIZ_ID: id, Name: name, Sector: sector, Neighborhood: 'Uptown', Employee_Count: '5', Annual_Revenue: '100000', Growth_Rate: '1' });
  const fm = food.SEAT.build(CYCLE, { root: r9, profiles: prof9, beats: { Employment_Roster: [],
    Business_Ledger: [biz('BIZ-93001', 'Pin Kitchen', 'Restaurant'), biz('BIZ-93002', 'Pin Tavern', 'Bar'), biz('BIZ-93003', 'Pin Salon', 'Salon')],
    LifeHistory_Log: [
      lh('POP-93001', 'source:prevEvening|evening:dinedOut', 'had dinner at Pin Kitchen last night', 'BIZ-93001'),
      lh('POP-93001', 'source:prevEvening|evening:dinedOut', 'had dinner at Pin Kitchen again', 'BIZ-93001'),
      lh('POP-93002', 'source:prevEvening|evening:dinedOut', 'grabbed a bite at Pin Kitchen last night', 'BIZ-93001'),
      lh('POP-93003', 'source:prevEvening|evening:nightOut', 'spent last night at Pin Kitchen\'s bar', 'BIZ-93001'),
      lh('POP-93004', 'source:prevEvening|evening:nightOut', 'spent last night at Pin Tavern', 'BIZ-93002'),
      lh('POP-93005', 'source:prevEvening|evening:dinedOut', 'had dinner at Pin Kitchen', ''),
      lh('POP-93006', 'source:prevEvening|evening:nightOut', 'got a trim at Pin Salon', 'BIZ-93003'),
      lh('POP-93006', 'source:occupation|evening:dinedOut', 'ate at Pin Kitchen on shift', 'BIZ-93001')] } });
  const fk = (fm.facts.find(f => /^The night before C\d+ at Pin Kitchen/.test(f.text)) || {}).text || '';
  const ft = (fm.facts.find(f => /^The night before C\d+ at Pin Tavern/.test(f.text)) || {}).text || '';
  ok('mason (engine.387): diners and a night out counted by distinct citizen, game week marked', fk === 'The night before C' + CYCLE + ' at Pin Kitchen: 2 citizens ate there, 1 citizen made a night of it there (a game-week night there)');
  ok('mason (engine.387): an unmarked place carries no game-week mark', ft === 'The night before C' + CYCLE + ' at Pin Tavern: 1 citizen made a night of it there');
  ok('mason (engine.387): a non-food place, a blank PlaceId and a non-prevEvening line count nowhere', !fm.facts.some(f => /at Pin Salon/.test(f.text)) && !/3 citizens ate/.test(fk));

  // (d) Kai: an art-scene night carries its First Friday events and the art-scene lines' citizens; another vibe, nothing
  carry({ nightlifeVibe: 'art-scene', cityEvents: [{ name: 'Pin Gallery Walk', neighborhood: 'KONO', tags: ['source:firstFriday', 'pool:FirstFriday'] }, { name: 'Pin Block Party', neighborhood: 'Uptown', tags: ['source:season'] }] });
  const kbeats = { Cultural_Ledger: [], Community_Programs: [], LifeHistory_Log: [lh('POP-93003', 'source:prevEvening|evening:vibe|nightmood:art-scene', 'argued about a painting for an hour last night')] };
  const ka = arts.SEAT.build(CYCLE, { root: r9, profiles: prof9, beats: kbeats });
  ok('kai (engine.387): an art-scene night lists its First Friday events only', (ka.facts || []).some(f => f.text === 'First Friday, the night before C' + CYCLE + ': Pin Gallery Walk (KONO)'));
  ok('kai (engine.387): the art-scene line\'s citizen is on his list', (ka.citizens || []).some(c => c.popid === 'POP-93003'));
  carry({ nightlifeVibe: 'quiet', cityEvents: [{ name: 'Pin Gallery Walk', neighborhood: 'KONO', tags: ['source:firstFriday'] }] });
  const kq = arts.SEAT.build(CYCLE, { root: r9, profiles: prof9, beats: kbeats });
  ok('kai (engine.387): another night\'s vibe adds nothing', !(kq.facts || []).some(f => /^First Friday/.test(f.text)) && !(kq.citizens || []).some(c => c.popid === 'POP-93003'));
  fsx9.rmSync(r9, { recursive: true, force: true });
}

if (failures) { console.error('\nbeatSlices tests: ' + failures + ' FAILURE(S)'); process.exit(1); }
console.log('\nbeatSlices tests: PASS');
