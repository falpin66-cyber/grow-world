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
  [0,"tool"],[1,"tool"],[2,"door"],[3,"lock"],[8,"consumable"],
  [9,"door"],[13,"door"],[19,"seed"],[20,"clothing"],[26,"door"],
  [18,"background"],[22,"background"],[23,"background"],[28,"other"],
  [64,"other"],[107,"other"],[115,"consumable"]
]);
const BACKGROUND_TYPES = new Set([18,22,23]);
const TILE_CATEGORIES = new Set(["block","background","door","lock"]);

export function resolveNativeItemClassification(item = {}) {
  const actionType = Number(item.actionType);
  const collisionType = Number(item.collisionType);
  const validAction = Number.isInteger(actionType) && actionType >= 0 && actionType < NATIVE_ACTION_TYPE_NAMES.length;
  const validCollision = Number.isInteger(collisionType) && collisionType >= 0 && collisionType < NATIVE_COLLISION_TYPE_NAMES.length;
  const category = validAction ? (CATEGORY_BY_ACTION_TYPE.get(actionType) ?? "block") : "other";
  const layer = BACKGROUND_TYPES.has(actionType) ? "background"
    : (actionType === 17 || actionType === 21 ? "foreground" : "unspecified");
  return Object.freeze({
    actionType: Number.isInteger(actionType) ? actionType : null,
    actionTypeName: validAction ? NATIVE_ACTION_TYPE_NAMES[actionType] : null,
    actionTypeKnown: validAction,
    category,
    itemKind: TILE_CATEGORIES.has(category) ? "tile" : category,
    isTileLike: TILE_CATEGORIES.has(category),
    layer,
    foregroundFlag: item.flags && typeof item.flags.foreground === "boolean" ? item.flags.foreground : null,
    collisionType: Number.isInteger(collisionType) ? collisionType : null,
    collisionTypeName: validCollision ? NATIVE_COLLISION_TYPE_NAMES[collisionType] : null,
    collisionTypeKnown: validCollision
  });
}
