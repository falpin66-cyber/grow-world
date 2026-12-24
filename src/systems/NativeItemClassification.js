/**
 * Native item classification based on the published ItemType and
 * TileCollisionType enums in Sensum.Framework's Growtopia item database reader.
 * Unknown values remain unknown; this module does not invent semantics.
 */
export const NATIVE_ACTION_TYPE_NAMES = Object.freeze([
  "Fist","Wrench","UserDoor","Lock","Gems","Treasure","Deadly","Trampoline",
  "Consumable","Gateway","Sign","SfxWithExtraFrame","Boombox","Door","Platform",
  "Bedrock","Lava","Normal","Background","Seed","Clothes","NormalWithExtraFrame",
  "BackgroundSfxWithExtraFrame","BackBoombox","Bouncy","Pointy","Portal","Checkpoint",
  "Musicnote","Ice","Unk30","Switcheroo","Chest","Mailbox","Bulletin","Pinata","Dice",
  "Component","Provider","Lab","Achievement","WeatherMachine","Scoreboard","Sungate",
  "Profile","DeadlyIfOn","HeartMonitor","DonationBox","ToyBox","Mannequin","Camera",
  "MagicEgg","GameBlock","GameGenerator","Xenonite","Dressup","Crystal","Burglar",
  "Compactor","Spotlight","Wind","DisplayBlock","VendingMachine","FishTank","PetFish",
  "Solar","Forge","GivingTree","GivingTreeStump","Steampunk","SteamLavaIfOn",
  "SteamOrgan","Tamagotchi","Sewing","Flag","LobsterTrap","ArtCanvas","BattleCage",
  "PetTrainer","SteamEngine","LockBot","SpecialWeather","SpiritStorage","DisplayShelf",
  "VipDoor","ChallengeTimer","ChallengeFlag","FishMount","Portrait","SpecialWeather2",
  "Fossil","FossilPrep","DnaMachine","Blaster","Valhowla","Chemsynth","Chemtank",
  "Storage","Oven","SuperMusic","GeigerCharger","AdventureReset","TombRobber","Faction",
  "RedFaction","GreenFaction","BlueFaction","Artifact","TrampolineMomentum",
  "FishGotchiTank","FishingBlock","ItemSucker","ItemPlanter","Robot","Command","Ticket",
  "StatsBlock","FieldNode","OuijaBoard","ArchitectMachine","Starship","AutoDelete",
  "Boombox2","AutoBreak","AutoHarvest","AutoHarvestSuck","LightningIfOn","PhasedBlock",
  "Mud","RootCutting","PasswordStorage","PhasedBlock2","Bomb","Pve","InfinityWeather",
  "Slime","Acid","Completionist","PunchToggle","AnzuBlock","FeedingBlock",
  "KrankensBlock","FriendsEntrance","Pearls"
]);

export const NATIVE_COLLISION_TYPE_NAMES = Object.freeze([
  "None","Solid","JumpThrough","Gateway","IfOff","OneWay","Vip","JumpDown",
  "Adventure","IfOn","Faction","Guild","Cloud","FriendsEntrance"
]);

const CATEGORY_BY_ACTION_TYPE = new Map([
  [0,"tool"],[1,"tool"],[2,"door"],[3,"lock"],[4,"other"],[5,"other"],
  [8,"consumable"],[9,"door"],[13,"door"],[18,"background"],
  [19,"seed"],[20,"clothing"],[22,"background"],[23,"background"],
  [26,"door"],[40,"other"],[44,"other"],[115,"consumable"],[142,"door"]
]);
// Explicitly recognized world-tile families. Unlisted action types are not
// promoted to blocks merely because their enum value is known.
const TILE_ACTION_TYPES = new Set([
  2,3,6,7,9,10,11,12,13,14,15,16,17,18,21,22,23,24,25,26,27,28,29,
  31,32,33,34,35,36,37,38,39,41,42,43,45,46,47,48,49,50,51,52,53,54,
  55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,
  77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,
  99,100,101,102,103,104,105,106,107,108,109,110,111,112,113,114,116,
  117,118,119,120,121,122,123,124,125,126,127,128,129,130,131,132,133,
  134,135,136,137,138,139,140,141,142,143
]);
const BACKGROUND_TYPES = new Set([18,22,23]);
const TILE_CATEGORIES = new Set(["block","background","door","lock"]);

export function resolveNativeItemClassification(item = {}) {
  const actionType = Number(item.actionType);
  const collisionType = Number(item.collisionType);
  const validAction = Number.isInteger(actionType) && actionType >= 0 && actionType < NATIVE_ACTION_TYPE_NAMES.length;
  const validCollision = Number.isInteger(collisionType) && collisionType >= 0 && collisionType < NATIVE_COLLISION_TYPE_NAMES.length;
  const category = validAction ? (CATEGORY_BY_ACTION_TYPE.get(actionType) ?? (TILE_ACTION_TYPES.has(actionType) ? "block" : "other")) : "other";
  const layer = BACKGROUND_TYPES.has(actionType) ? "background"
    : (actionType === 17 || actionType === 21 ? "foreground" : "unspecified");
  return Object.freeze({
    actionType: Number.isInteger(actionType) ? actionType : null,
    actionTypeName: validAction ? NATIVE_ACTION_TYPE_NAMES[actionType] : null,
    actionTypeKnown: validAction,
    category,
    itemKind: TILE_CATEGORIES.has(category) ? "tile" : category,
    isTileLike: validAction && TILE_ACTION_TYPES.has(actionType) && TILE_CATEGORIES.has(category),
    layer,
    foregroundFlag: item.flags && typeof item.flags.foreground === "boolean" ? item.flags.foreground : null,
    collisionType: Number.isInteger(collisionType) ? collisionType : null,
    collisionTypeName: validCollision ? NATIVE_COLLISION_TYPE_NAMES[collisionType] : null,
    collisionTypeKnown: validCollision
  });
}
