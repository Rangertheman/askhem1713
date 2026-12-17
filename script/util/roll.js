import { YearZeroRoll } from "../lib/yzur.js";
import ChatMessageAskhem, { buildChatCard } from "./chat.js";

export function prepareRollNewDialog(
  sheet,
  testName,
  baseDiceLines = [],
  damageDefault = null,
  gearBonus = null,
  talentBonus = null,
  recoveryBonus = null,
  criticalInjuryBonus = null,
  attributeKey = null,
  skillKey = null,
  item = null,
  passedSkillKey = null
) {
  let baseLines = [];
  let baseDiceDice = 0;
  let conditionsPenalties = 0;
  let breakdown = [];

  baseDiceLines.forEach((element) => {
    if (element == null) return;
    if (element.type === "conditions" && game.settings.get("askhem1713", "conditionAlternativeRule"))
      return;

    let tooltip = element.tooltip ?? "";
    baseLines.push(
      `
<div class="flex row" style="flex-basis: 35%; justify-content: space-between; width: 100%; padding-left: 5px; padding-right: 5px;">
<p style="text-transform: capitalize; white-space:nowrap;">` +
      element.name +
      `: </p>
<input style="text-align: center; background: #ffffff; border: 1px solid #846758; border-radius: 4px;" type="text" value="` +
      element.value +
      `" readonly data-tooltip="` +
      tooltip +
      `" data-tooltip-direction="RIGHT" data-tooltip-class="askhem-tooltip"/></div>`
    );

    baseDiceDice += parseInt(element.value, 10);
    var moreInfo = tooltip
      ? `<ul><li>${tooltip.replaceAll("<br>", "</li><li>")}</li></ul>`
      : "";
    breakdown.push(
      `${element.name}: ${adjustBonusText(element.value)}${moreInfo}`
    );
    if (element.type === "conditions")
      conditionsPenalties = parseInt(element.value, 10);
  });

  let bonusHtml = buildInputHtmlDialog(
    game.i18n.localize("ROLL.BONUS"),
    0,
    "bonus"
  );
  let damageHtml =
    damageDefault === null
      ? ""
      : buildInputHtmlDialog(
        game.i18n.localize("ROLL.DAMAGE"),
        damageDefault,
        "damage"
      );

  let gearHtml = buildGearSelectHtmlDialog(gearBonus);
  let talentHtml = buildSelectMultipleHtmlDialog(
    talentBonus,
    "TALENT.NAME",
    "talent"
  );
  let upgradeHtml = buildSelectMultipleHtmlDialog(
    recoveryBonus,
    "UPGRADE.NAME",
    "upgrade"
  );
  let criticalInjuriesHtml = buildSelectMultipleHtmlDialog(
    criticalInjuryBonus,
    "CRITICAL_INJURY.NAME",
    "criticalInjury"
  );

  let extraLines = [];
  extraLines.push(gearHtml);
  extraLines.push(talentHtml);
  extraLines.push(criticalInjuriesHtml);
  extraLines.push(upgradeHtml);
  extraLines.push(bonusHtml);
  extraLines.push(damageHtml);
  const extraLinesHtml = extraLines.join("");
  const baseLinesHtml = baseLines.join("");

  let d = new Dialog(
    {
      title: testName,
      content: buildDivHtmlNewDialog(
        testName,
        baseLinesHtml,
        baseDiceDice,
        extraLinesHtml
      ),
      buttons: {
        roll: {
          icon: '<i class="fas fa-check"></i>',
          label: game.i18n.localize("ROLL.ROLL"),
          callback: (html) => {
            let bonus = parseInt(html.find("#bonus")[0].value, 10);
            let gear = 0;
            var talent = 0;
            var criticalInjury = 0;
            var upgrades = 0;
            var damage = 0;
            let gearSelect = html.find("#gear")[0];
            let talentSelect = html.find("#talent")[0];
            let criticalInjurySelect = html.find("#criticalInjury")[0];
            let upgradeSelect = html.find("#upgrade")[0];
            let damageInput = html.find("#damage")[0];
            if (gearSelect) {
              if (gearSelect.value != 0) {
                breakdown.push(gearSelect.selectedOptions[0].text);
                gear = parseInt(gearSelect.value, 10);
              }
            }
            if (talentSelect) {
              let conditionsIgnored = false;
              let options = talentSelect.selectedOptions;
              Array.from(options).map(({ text, value }) => {
                let selectedTalent = talentBonus.find((x) => x.name == value);
                breakdown.push(text);
                if (
                  selectedTalent.bonusType == "skill" ||
                  selectedTalent.bonusType == "fear"
                )
                  talent += parseInt(selectedTalent.bonus, 10);
                else if (selectedTalent.bonusType === "damage")
                  damage += parseInt(selectedTalent.bonus, 10);
                else if (
                  selectedTalent.bonusType.startsWith("ignoreCondition") &&
                  !conditionsIgnored
                ) {
                  talent += -conditionsPenalties;
                  conditionsIgnored = true;
                }
              });
            }
            if (criticalInjurySelect) {
              let options = criticalInjurySelect.selectedOptions;
              Array.from(options).map(({ text, value }) => {
                let selectedCriticalInjury = criticalInjuryBonus.find((x) => x.name == value);
                breakdown.push(text);
                criticalInjury += parseInt(selectedCriticalInjury.bonus, 10);
              });
            }
            if (upgradeSelect) {
              let options = upgradeSelect.selectedOptions;
              Array.from(options).map(({ text, value }) => {
                let selectedUpgrade = recoveryBonus.find((x) => x.name == value);
                if (!selectedUpgrade)
                  return;
                breakdown.push(text);
                upgrades += parseInt(selectedUpgrade.bonus, 10);
              });
            }
            if (damageInput) damage += parseInt(damageInput.value, 10);
            if (bonus > 0)
              breakdown.push(
                `${game.i18n.localize("ROLL.BONUS")}: ${adjustBonusText(bonus)}`
              );
            roll(
              sheet,
              testName,
              baseDiceDice,
              0,
              bonus + gear + talent + upgrades + criticalInjury,
              damage,
              breakdown,
              item,
              passedSkillKey
            );
          },
        },
        cancel: {
          icon: '<i class="fas fa-times"></i>',
          label: game.i18n.localize("ROLL.CANCEL"),
          callback: () => { },
        },
      },
      default: "roll",
      close: () => { },
    },
    { width: "330" }
  );
  d.render(true);
}

export function roll(
  sheet,
  testName,
  attribute,
  skill,
  bonus,
  damage,
  breakdown,
  item = null,
  skillKey = null
) {
  sheet.dices = new YearZeroRoll();
  sheet.lastTestName = testName;
  sheet.lastDamage = damage;
  let numberOfDice = attribute + skill + bonus;

  rollDice(sheet, numberOfDice, breakdown, item, skillKey);
}

export async function push(sheet, message = null) {
  if (!sheet.dices) {
    return;
  }
  
  let roll = sheet.dices;

  if (!roll.pushable) return;
  
  await roll.push();

  let actor = game.actors.get(sheet.object._id);
  let onesCount = 0;
  let currentMiasma = 0;

  if (actor) {
    onesCount = roll.baneCount || roll.count('skill', 1);
    currentMiasma = foundry.utils.getProperty(actor, "system.miasma") || 0;
  }

  sheet.dices = roll;

  if (actor && onesCount > 0) {
    let table = game.tables.getName("Missödestabell");
    if (table) {
      let rollFormula = `1d6*10 + 1d6 + ${currentMiasma}`;
      let t66Roll = new Roll(rollFormula);
      await t66Roll.evaluate();
      
      let totalResult = t66Roll.total;
      let extraMiasmaToAdd = 0;
      let targetRollForTable = totalResult;

      if (totalResult >= 41 && totalResult <= 51) {
        let miseryItem = actor.items.find(i => i.type === "misery");
        if (miseryItem) {
          let currentSymptom = parseInt(miseryItem.system.symptom) || 0;
          
          if (currentSymptom === 0) {
            await miseryItem.update({
              "system.symptom": -1,
              "system.symptomName": "Svåra symptom (-1)"
            });
          } else if (currentSymptom === -1) {
            await miseryItem.update({
              "system.symptom": -2,
              "system.symptomName": "Outhärdliga symptom (-2)"
            });
          } else if (currentSymptom <= -2) {
            targetRollForTable = 58;
            totalResult = 58;
          }
        }
      } else if (totalResult >= 26 && totalResult <= 40) {
        extraMiasmaToAdd = 1;
      }

      let exactRoll = new Roll(String(targetRollForTable));
      await exactRoll.evaluate();
      let drawn = await table.draw({ roll: exactRoll, displayChat: false });
      
      if (drawn && drawn.results) {
        let resultText = drawn.results.map(r => r.text).join("<br>");
        let token = actor.prototypeToken?.texture?.src || actor.img || "systems/askhem1713/asset/unkown_roller.svg";
        
        let content = `
          <div class="card-holder">
            <img src="${token}" width="45" height="45" class="roll-token" />
            <div class="askhem chat-card" data-owner-id="${actor.id}">
              <div class="card-content borderimg">
                <div class="dice-roll flexcol">
                  <div class="dice-flavor" style="text-transform: uppercase; text-align: left !important;">MISSÖDESTABELL (${totalResult})</div>
                  <div class="dice-result" style="text-align: left; padding: 5px 0; font-family: Lin, sans-serif; font-size: 1.1em; line-height: 1.4em;">
                    ${resultText}
                  </div>
                </div>
              </div>
            </div>
          </div>`;
          
        await ChatMessage.create({
          speaker: ChatMessage.getSpeaker({ actor: actor }),
          content: content,
          user: game.user.id
        });

        if (extraMiasmaToAdd > 0) {
          onesCount += extraMiasmaToAdd;
        }
      }
    } else {
      ui.notifications.warn("Ingen tabell med namnet 'Missödestabell' hittades.");
    }

    let newMiasma = currentMiasma + onesCount;
    await actor.update({ "system.miasma": newMiasma });
  }

  let pressFlavor = "PRESSAT SLAG";
  let token = actor ? actor.prototypeToken?.texture?.src : null;

  await roll.toMessage({
    speaker: ChatMessage.getSpeaker({ actor: actor, token: token }),
    flavor: pressFlavor
  }, {
    rollMode: game.settings.get("core", "rollMode")
  });

const attackMeta = sheet.lastCombatAttack;
  if (roll.successCount > 0 && attackMeta?.defenderId && attackMeta.baseDamage > 0) {
    const defenderToken =
      game.user.targets?.first?.() ?? Array.from(game.user.targets || [])[0] ?? null;
    const rawDamage = attackMeta.baseDamage + Math.max(0, roll.successCount - 1);
    const combatHtml = buildApplyDamageButtonHtml({
      attackerId: attackMeta.attackerId,
      defenderId: attackMeta.defenderId,
      defenderTokenId: defenderToken?.id ?? null,
      defenderName: attackMeta.defenderName,
      baseDamage: attackMeta.baseDamage,
      attackSuccesses: roll.successCount,
      rawDamage,
      isRanged: attackMeta.isRanged,
    });

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor, token }),
      content: combatHtml,
      user: game.user.id,
    });
  }

  if (message) {
    await message.delete();
  }
}

async function rollDice(sheet, numberOfDice, breakdown, item = null, skillKey = null) {
  let actor = game.actors.get(sheet.object._id);
  let token = actor.prototypeToken.texture.src;

  if (numberOfDice <= 0) {
    numberOfDice = 1;
  }

 let isPlayer = actor.type === "player";
  let isMagic = item && item.type === "magic";
  let maxPushValue = (isPlayer && !isMagic) ? 1 : 0;

  let dice = {
    term: "s",
    number: numberOfDice,
  };

  let options = {
    name: sheet.lastTestName,
    token: token,
    damage: sheet.lastDamage,
    breakdown: breakdown,
    maxPush: maxPushValue,
    yzGame: "ask",
  };

  let r = YearZeroRoll.forge(
    dice,
    {
      owner: actor.id,
      token: token,
      name: sheet.lastTestName,
      damage: sheet.lastDamage,
      maxPush: maxPushValue,
      yzGame: "ask",
    },
    options
  );

  await r.evaluate();

  await r.toMessage({
    speaker: ChatMessage.getSpeaker({ actor: actor, token: token }),
  });

  sheet.dices = r;

  const defenderToken =
    game.user.targets?.first?.() ?? Array.from(game.user.targets || [])[0] ?? null;
  const defender = defenderToken?.actor ?? null;
  const isRangedAttack = skillKey === "rangedCombat" || item?.system?.skill === "rangedCombat";
  const baseDamage = Number(sheet.lastDamage) || 0;


  sheet.lastCombatAttack = {
    attackerId: actor.id,
    defenderId: defender?.id ?? null,
    defenderName: defender?.name ?? null,
    baseDamage,
    isRanged: Boolean(isRangedAttack),
    testName: sheet.lastTestName,
  };

   if (r.successCount > 0 && defender && baseDamage > 0) {
    const rawDamage = baseDamage + Math.max(0, r.successCount - 1);
    const combatHtml = buildApplyDamageButtonHtml({
      attackerId: actor.id,
      defenderId: defender.id,
      defenderTokenId: defenderToken?.id ?? null,
      defenderName: defender.name,
      baseDamage,
      attackSuccesses: r.successCount,
      rawDamage,
      isRanged: Boolean(isRangedAttack),
    });

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor, token }),
      content: combatHtml,
      user: game.user.id,
    });
  } else if (r.successCount > 0 && !defender && baseDamage > 0) {
    ui.notifications.info(
      "Ingen target markerad – markera målet (T) för att få fram knappen Applicera skada."
    );
  }

  if (skillKey === "learning" && r.successCount === 0 && actor) {
    let hasLearningTalent = actor.items.some(i => i.type === "talent" && i.name.trim().toLowerCase() === "lärd");
    if (hasLearningTalent) {
      let gmUsers = game.users.filter(u => u.isGM && u.active).map(u => u.id);
      if (gmUsers.length > 0) {
        let content = `
          <div class="card-holder">
            <div class="askhem chat-card">
              <div class="card-content borderimg" style="padding: 8px;">
                <p><b>${actor.name}</b> misslyckades med ett Lärdomsslag, men har talangen <b>Lärd</b>.</p>
                <p>Ligger ämnet inom rollpersonens kunskapsområde?</p>
                <div style="display: flex; gap: 8px; margin-top: 8px; justify-content: center;">
                  <button class="learn-talent-btn" data-action="yes" data-actor-id="${actor.id}" style="flex: 2; padding: 4px 6px; cursor: pointer; white-space: nowrap; font-size: 0.9em;">Ja (Skapa framgång)</button>
                  <button class="learn-talent-btn" data-action="no" style="flex: 1; padding: 4px 6px; cursor: pointer; white-space: nowrap; font-size: 0.9em;">Nej</button>
                </div>
              </div>
            </div>
          </div>`;

        await ChatMessage.create({
          content: content,
          whisper: gmUsers,
          speaker: ChatMessage.getSpeaker({ actor: actor, token: token })
        });
      }
    }
  }

if (item && item.type !== "weapon" && r.successCount > 0) {
    let description = item.system.description || "";

    let content = `
      <div class="card-holder">
        <img src="${token}" width="45" height="45" class="roll-token" />
        <div class="askhem chat-card" data-owner-id="${actor.id}">
          <div class="card-content borderimg">
            <div class="dice-roll flexcol">
              <div class="dice-flavor" style="text-transform: uppercase; text-align: left !important;">${item.name}</div>
              <div class="dice-result" style="text-align: left; padding: 5px 0; font-family: Lin, sans-serif; font-size: 1.1em; line-height: 1.4em;">
                ${description}
              </div>
            </div>
          </div>
        </div>
      </div>`;

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: actor, token: token }),
      content: content,
      user: game.user.id
    });
  }
}

function buildInputHtmlDialog(diceName, diceValue, type) {
  return (
    `
    <div class="flex row" style="flex-basis: 35%; justify-content: space-between; width: 100%;">
    <p style="text-transform: capitalize; white-space:nowrap;">` +
    diceName +
    `: </p>
    <input id="` +
    type +
    `" style="text-align: center; background: #ffffff; border: 1px solid #846758; border-radius: 4px;" type="text" value="` +
    diceValue +
    `"/></div>`
  );
}

function buildGearSelectHtmlDialog(options) {
  if (options == null || options.length == 0) return "";

  var html = [];
  html.push(
    `<div class="flex row" style="flex-basis: 35%; justify-content: space-between;">`
  );
  html.push(
    `<p style="text-transform: capitalize; white-space:nowrap; margin-top: 4px;">` +
    game.i18n.localize("GEAR.NAME") +
    `: </p></div>`
  );
  html.push(`<div class="flex row" style="width: 100%;">`);
  html.push(`<select id="gear" style="width: 100%;" data-tooltip-direction="RIGHT" data-tooltip-class="askhem-tooltip">`);
  html.push(`<option value="0">None (0)</option>`);
  options.forEach((element) => {
    let bonusValue = adjustBonusText(element.bonus);
    var descriptionWithoutTags = $("<p>").html(element.description).text();
    html.push(
      `<option value="` +
      element.bonus +
      `" data-tooltip="` +
      descriptionWithoutTags +
      `">` +
      element.name +
      ` (` +
      bonusValue +
      `)` +
      `</option>`
    );
  });
  html.push(`</select></div>`);
  return html.join("");
}

function buildSelectMultipleHtmlDialog(options, name, id) {

  if (options == null || options.length == 0) return "";

  let html = [];
  html.push(
    `<div class="flex row" style="flex-basis: 35%; justify-content: space-between;">`
  );
  html.push(
    `<p style="text-transform: capitalize; white-space:nowrap; margin-top: 4px;">${game.i18n.localize(name)}: </p></div>`
  );
  html.push(`<div class="flex row" style="width: 100%;">`);
  html.push(`<select id="${id}" style="width: 100%;" multiple data-tooltip-direction="RIGHT" data-tooltip-class="askhem-tooltip">`);
  options.forEach((element) => {
    let descriptionWithoutTags = $("<p>").html(element.description).text();
    let requiresBonus =
      CONFIG.askhem.bonusTypeRequiresBonus.indexOf(element.bonusType) > -1;
    let bonusValue = requiresBonus ? parseInt(element.bonus, 10) : null;
    if (bonusValue) bonusValue = `: ${adjustBonusText(bonusValue)}`;
    let bonusInfo =
      (element.bonusType
        ? game.i18n.localize(CONFIG.askhem.bonusType[element.bonusType])
        : "") + (bonusValue ?? "");
    const fullDescription = `${element.name}<br>${bonusInfo}<br>${element.description}`;
    html.push(
      `<option value="${element.name}" data-tooltip="${fullDescription}">${element.name} (${bonusInfo})</option>`
    );
  });
  html.push(`</select></div>`);
  return html.join("");
}

function buildDivHtmlNewDialog(
  testName,
  baseDiceHtml,
  baseDiceValue,
  extraLinesHtml
) {
  let dialogHtmlContent = [];
  dialogHtmlContent.push("<div class='askhem roll-dialog'>");
  dialogHtmlContent.push(`<div class="roll-fields">`);
  dialogHtmlContent.push(
    `<h2 class="title" style="width: 97%; margin: auto;"> ` +
    game.i18n.localize("ROLL.TEST") +
    `: ` +
    testName +
    `</h2>`
  );
  dialogHtmlContent.push(
    `<div class="flex column grow align-center heavy-border" style="width:300px;">` +
    baseDiceHtml +
    ` 
<div align-center style="flex-basis:33%;"> <strong>` +
    game.i18n.localize("ROLL.BASE.POOL") +
    `:</strong> ` +
    baseDiceValue +
    `</div></div>`
  );
  dialogHtmlContent.push(
    `<div class="flex column grow align-center light-border" style="width:300px; margin:auto; padding:5px; margin-bottom: 3px;">` +
    extraLinesHtml +
    `</div></div>`
  );
  dialogHtmlContent.push("</div></div>");
  return dialogHtmlContent.join("");
}

export function adjustBonusText(bonus) {
  bonus = parseInt(bonus, 10);
  return bonus > 0 ? "+" + bonus : bonus;
}

export function totalRoll(messageText, chatData) {
  const pattern = /^\/r ((\d*)d(\d+).*$)/g;
  const matches = [...messageText.toLowerCase().matchAll(pattern)];
  const customRolls = {
    "66": "1d6*10+1d6",
    "666": "1d6*100+1d6*10+1d6",
    "6666": "1d6*1000+1d6*100+1d6*10+1d6"
  };
  if (matches.length == 0)
    return true;

  let actor = undefined;
  if (chatData.speaker.actor)
    actor = game.actors.get(chatData.speaker.actor);

  const diceTerm = matches[0][3];
  const formula = customRolls[diceTerm];
  const numberDice = parseInt(matches[0][2] ? matches[0][2] : "1");

  if (Object.keys(customRolls).indexOf(diceTerm) == -1) {
    return true;
  }

  for (let index = 0; index < numberDice; index++) {
    createCustomRoll(actor, customRolls[diceTerm], `D${diceTerm}`);
  }
  return false;
}

async function createCustomRoll(actor, formula, name) {
  let options = {
    token: actor?.img,
    type: "total"
  };

  let templateData = {
    flavor: `${name} ${game.i18n.localize("ROLL.ROLL")}`,
    type: "total"
  };

  const roll = Roll.create(formula, options);

  let messageData = {
    content: await roll.render(templateData),
  };
  let rollMode = game.settings.get("core", "rollMode");

  await roll.toMessage(messageData, { rollMode });
}

export function registerGearSelectTooltip() {
  $("body").on("change", "#gear", function (e) {
    var optionSelected = $("option:selected", this);
    var tooltip = optionSelected.attr("data-tooltip") ?? "";
    $(this).attr("data-tooltip", tooltip);
  });
}
export function buildApplyDamageButtonHtml({
  attackerId,
  defenderId,
  defenderTokenId,
  defenderName,
  baseDamage,
  attackSuccesses,
  rawDamage,
  isRanged,
}) {
  const attacker = attackerId ? game.actors?.get(attackerId) : null;
  const tokenImg =
    attacker?.prototypeToken?.texture?.src ||
    attacker?.img ||
    "systems/askhem1713/asset/unkown_roller.svg";
  const ownerAttr = attacker?.id ? ` data-owner-id="${attacker.id}"` : "";

  return `
    <div class="card-holder">
      <img src="${tokenImg}" width="45" height="45" class="roll-token" />
      <div class="askhem chat-card"${ownerAttr}>
        <div class="card-content borderimg">
          <div class="dice-roll flexcol">
            <div class="dice-flavor" style="text-transform: uppercase; text-align: left !important;">ANFALL – ${defenderName || "MÅL"}</div>
            <div class="dice-result" style="text-align: left; padding: 5px 0; font-family: Lin, sans-serif; font-size: 1.1em; line-height: 1.4em;">
              <div class="askhem-combat-action" style="margin-top: 6px;">
                <button type="button" class="askhem-apply-damage-btn"
                  data-attacker-id="${attackerId || ""}"
                  data-defender-id="${defenderId || ""}"
                  data-defender-token-id="${defenderTokenId || ""}"
                  data-base-damage="${baseDamage}"
                  data-attack-successes="${attackSuccesses}"
                  data-is-ranged="${isRanged ? "1" : "0"}"
                  style="display: block; width: 100%; max-width: 100%; padding: 6px 15px; height: auto; min-height: 30px; cursor: pointer; background-color: rgb(243, 239, 230) !important; color: rgb(65, 32, 23) !important; border: 1px solid rgb(132, 103, 88) !important; border-radius: 6px; font-family: 'Baskerfille', serif !important; font-size: 14px !important; font-weight: 400 !important; letter-spacing: normal; line-height: normal; text-align: center; white-space: normal; word-break: break-word; box-sizing: border-box; box-shadow: none;"
                  onmouseover="this.style.backgroundColor='rgb(233, 227, 214)';"
                  onmouseout="this.style.backgroundColor='rgb(243, 239, 230)';">
                  Applicera skada (${rawDamage}) på ${defenderName}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>`;
}

function buildCombatSummaryCardHtml(actor, title, bodyHtml) {
  const tokenImg =
    actor?.prototypeToken?.texture?.src ||
    actor?.img ||
    "systems/askhem1713/asset/unkown_roller.svg";
  const ownerAttr = actor?.id ? ` data-owner-id="${actor.id}"` : "";

  return `
    <div class="card-holder">
      <img src="${tokenImg}" width="45" height="45" class="roll-token" />
      <div class="askhem chat-card"${ownerAttr}>
        <div class="card-content borderimg">
          <div class="dice-roll flexcol">
            <div class="dice-flavor" style="text-transform: uppercase; text-align: left !important;">${title}</div>
            <div class="dice-result" style="text-align: left; padding: 5px 0; font-family: Lin, sans-serif; font-size: 1.1em; line-height: 1.4em;">
              ${bodyHtml}
            </div>
          </div>
        </div>
      </div>
    </div>`;
}

async function rollInlineYzurDice(actor, flavor, diceCount) {
  const token = actor.prototypeToken?.texture?.src || actor.img;
  const roll = YearZeroRoll.forge(
    { term: "s", number: Math.max(1, diceCount) },
    {
      owner: actor.id,
      token,
      name: flavor,
      maxPush: 0,
      yzGame: "ask",
    },
    {
      name: flavor,
      token,
      maxPush: 0,
      yzGame: "ask",
    }
  );
  await roll.evaluate();
  await roll.toMessage({
    speaker: ChatMessage.getSpeaker({ actor, token }),
    flavor,
  });
  return roll;
}

async function markActorDefeated(actor) {
  if (!actor) return;

  const deadEffectId = CONFIG.specialStatusEffects?.DEFEATED || "dead";
  const statusDef = Array.isArray(CONFIG.statusEffects)
    ? CONFIG.statusEffects.find((e) => e.id === deadEffectId || e._id === deadEffectId)
    : null;
  const effectImg = statusDef?.img || "icons/svg/skull.svg";

  // 1. Markera i aktiv strid
  const combat = game.combat;
  if (combat) {
    const combatants = combat.combatants.filter(
      (c) =>
        c.actorId === actor.id ||
        c.actor?.id === actor.id ||
        c.token?.actor?.id === actor.id
    );
    for (const combatant of combatants) {
      if (!combatant.defeated) {
        await combatant.update({ defeated: true });
      }
    }
  }

  // 2. Samla målaktörer och canvas-tokens
  const canvasTokens =
    canvas?.tokens?.placeables?.filter(
      (t) =>
        t.actor?.id === actor.id ||
        t.document?.actorId === actor.id ||
        t.actor === actor
    ) || [];

  const targetActors = new Set([actor]);
  for (const tok of canvasTokens) {
    if (tok.actor) targetActors.add(tok.actor);
  }

  // 3. Lägg till döds-ActiveEffect om den saknas
  for (const targetActor of targetActors) {
    const hasDead = targetActor.effects?.some(
      (e) =>
        e.statuses?.has?.(deadEffectId) ||
        e.flags?.core?.statusId === deadEffectId ||
        e.getFlag?.("core", "statusId") === deadEffectId
    );

    if (!hasDead) {
      await targetActor.createEmbeddedDocuments("ActiveEffect", [
        {
          name: statusDef?.name ? game.i18n.localize(statusDef.name) : "Död",
          img: effectImg,
          statuses: [deadEffectId],
          flags: { core: { statusId: deadEffectId } },
        },
      ]);
    }
  }

   if (ui.combat?.rendered) {
    ui.combat.render();
  }
}

export async function evaluateCriticalInjuryOnDamage(actor, previousDamage, newDamage) {
  if (!actor || actor.type !== "player") return "";

  const prevDmg = parseInt(previousDamage, 10) || 0;
  const currDmg = parseInt(newDamage, 10) || 0;

  const baseStrength = parseInt(
    actor.system.attribute?.strength?.value ??
      actor.system.attributes?.strength?.value,
    10
  ) || 1;

  let seglivadCount = 0;
  actor.items.forEach((item) => {
    if (
      item.type === "talent" &&
      item.name &&
      item.name.trim().toLowerCase() === "seglivad"
    ) {
      seglivadCount++;
    }
  });
  if (seglivadCount > 3) seglivadCount = 3;

  const maxStrength = baseStrength + seglivadCount;

  // Trigga bara när gränsen passeras eller nås vid denna skadehändelse
  if (prevDmg >= maxStrength || currDmg < maxStrength) return "";

  const table = game.tables.getName("Kritisk skada");
  if (!table) {
    ui.notifications.warn("Ingen tabell med namnet 'Kritisk skada' hittades.");
    return "";
  }

  const draw = await table.draw({ displayChat: true });
  if (!draw || !draw.results || draw.results.length === 0) return "";

  const result = draw.results[0];
  let referencedDoc = null;
  if (result.documentId) {
    referencedDoc =
      (await fromUuid(result.documentId)) || game.items.get(result.documentId);
  }
  if (!referencedDoc && result.text) {
    referencedDoc = game.items.getName(result.text);
  }

  if (!referencedDoc) {
    ui.notifications.warn(
      "Det dragna tabellresultatet kunde inte hittas som ett föremål."
    );
    return "";
  }

  const injuryData = referencedDoc.toObject();
  injuryData.system = injuryData.system || {};

  for (const field of ["timeLimit", "fatal"]) {
    const rawValue = injuryData.system[field];
    if (rawValue && typeof rawValue === "string") {
      const matchDice = rawValue.trim().match(/(\d+[t|d]\d*)/i);
      if (matchDice) {
        let formula = matchDice[1].replace(/t/gi, "d");
        if (/^\d+d$/i.test(formula)) {
          formula += "6";
        }
        try {
          const diceRoll = new Roll(formula);
          await diceRoll.evaluate();

          let updatedValue = rawValue.replace(matchDice[1], diceRoll.total);
          if (field === "timeLimit" && diceRoll.total === 1) {
            updatedValue = updatedValue.replace(/dagar/gi, "dag");
          }

          injuryData.system[field] = updatedValue;
        } catch (err) {
          console.error("Kunde inte utvärdera tärningsformel:", formula, err);
        }
      }
    }
  }

  await actor.createEmbeddedDocuments("Item", [injuryData]);

  return `<p><b>${actor.name}</b> har blivit bruten och ådrog sig kritisk skada: <b>${injuryData.name}</b>!</p>`;
}

const pendingDefenseResolvers = new Map();

export function resolveDefenseChoice(requestId, choice) {
  const resolver = pendingDefenseResolvers.get(requestId);
  if (resolver) {
    pendingDefenseResolvers.delete(requestId);
    resolver(choice || "none");
  }
}

export async function openDefenseReactionDialog({
  defender,
  remainingSuccesses,
  baseDamage,
  isRanged,
  canParry,
}) {
  return new Promise((resolve) => {
    const buttons = {};
    if (canParry) {
      buttons.parry = {
        label: "Parera (Närstrid)",
        callback: () => resolve("parry"),
      };
    }
    buttons.dodge = {
      label: "Undvika (Rörlighet)",
      callback: () => resolve("dodge"),
    };
    buttons.none = {
      label: "Ingen reaktion",
      callback: () => resolve("none"),
    };

    new Dialog(
      {
        title: `Försvar: ${defender.name}`,
        content: `
          <div class="heavy-border" style="padding: 12px; background: #fdfaf7; color: #412017; font-family: Lin, sans-serif;">
            <p style="margin: 0 0 10px 0; font-size: 1.1em; line-height: 1.4;">
              <b>${defender.name}</b> attackeras (${remainingSuccesses} framgångar, grundskada ${baseDamage}).${
                isRanged ? "<br><em>Eldvapen kan inte pareras, bara undvikas.</em>" : ""
              }
            </p>
          </div>`,
        buttons,
        close: () => resolve("none"),
      },
      {
        classes: ["dialog", "askhem", "askhem-defense-dialog"],
        width: 460,
        render: (html) => {
          const dialogButtons = html.find(".dialog-buttons button");
          dialogButtons.css({
            background: "#412017",
            color: "#e2c8b6",
            border: "1px solid #846758",
            borderRadius: "4px",
            fontFamily: "Berolina, serif",
            fontSize: "1.05em",
            padding: "6px 10px",
            minHeight: "36px",
            lineHeight: "1.2",
            whiteSpace: "nowrap",
            flex: "1 1 auto",
            boxShadow: "none",
          });
        },
      }
    ).render(true);
  });
}

async function promptPlayerForDefense({
  defender,
  defenderTokenId,
  remainingSuccesses,
  baseDamage,
  isRanged,
  canParry,
}) {
  const ownerLevel = CONST?.DOCUMENT_OWNERSHIP_LEVELS?.OWNER ?? 3;
  const owningPlayer = game.users.find(
    (u) =>
      !u.isGM &&
      u.active &&
      (defender.ownership?.[u.id] === ownerLevel ||
        defender.testUserPermission(u, "OWNER"))
  );

  if (!owningPlayer) {
    const hasInactiveOwner = game.users.some(
      (u) =>
        !u.isGM &&
        !u.active &&
        (defender.ownership?.[u.id] === ownerLevel ||
          defender.testUserPermission(u, "OWNER"))
    );
    if (hasInactiveOwner && game.user.isGM) {
      ui.notifications.warn(
        `Ägaren till ${defender.name} är inte aktiv – försvarsdialogen visas för spelledaren.`
      );
    }
    return openDefenseReactionDialog({
      defender,
      remainingSuccesses,
      baseDamage,
      isRanged,
      canParry,
    });
  }

  const requestId = foundry.utils.randomID();

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      pendingDefenseResolvers.delete(requestId);
      resolve("none");
    }, 60000);

    pendingDefenseResolvers.set(requestId, (choice) => {
      clearTimeout(timer);
      resolve(choice);
    });

    game.socket.emit("system.askhem1713", {
      type: "requestDefenseChoice",
      requestId,
      targetUserId: owningPlayer.id,
      defenderId: defender.id,
      defenderTokenId: defenderTokenId || "",
      remainingSuccesses,
      baseDamage,
      isRanged,
      canParry,
    });
  });
}

export function markDamageButtonApplied(button) {
  if (!button) return;
  if (!button.dataset.originalLabel) {
    button.dataset.originalLabel = button.textContent.trim();
  }
  button.disabled = true;
  button.style.opacity = "0.55";
  button.style.cursor = "default";
  button.textContent = "Skada applicerad";
}

export async function executeCombatDamageAsGm({
  defenderId,
  defenderTokenId,
  attackerId,
  baseDamage,
  attackSuccesses,
  isRanged,
}) {
  const defenderToken = defenderTokenId ? canvas?.tokens?.get(defenderTokenId) : null;
  if (defenderToken && defenderId && defenderToken.actor && defenderToken.actor.id !== defenderId) {
    ui.notifications.warn("Mål-token matchar inte angiven försvarare.");
    return;
  }

  const defender = defenderToken?.actor ?? game.actors.get(defenderId);
  if (!defender) {
    ui.notifications.warn("Kunde inte hitta försvararen.");
    return;
  }

  const rawSuccesses = Number.isFinite(Number(attackSuccesses))
    ? Math.trunc(Number(attackSuccesses))
    : 0;
  const rawBaseDamage = Number.isFinite(Number(baseDamage))
    ? Math.trunc(Number(baseDamage))
    : 0;

  let remainingSuccesses = Math.max(0, Math.min(rawSuccesses, 99));
  const parsedBaseDamage = Math.max(0, Math.min(rawBaseDamage, 99));
  const ranged = Boolean(isRanged);
  let defenseSummary = "";

  // 1. Steg för att parera eller undvika (om försvararen är en rollperson)
  if (defender.type === "player") {
    const hasMeleeWeapon = defender.items.some(
      (i) => i.type === "weapon" && i.system?.skill === "closeCombat"
    );
    const hasShield = defender.items.some(
      (i) => i.type === "armor" && Boolean(i.system?.isShield)
    );
    const canParry = !ranged && (hasMeleeWeapon || hasShield);

    const choice = await promptPlayerForDefense({
      defender,
      defenderTokenId,
      remainingSuccesses,
      baseDamage: parsedBaseDamage,
      isRanged: ranged,
      canParry,
    });

    if (choice === "parry" || choice === "dodge") {
      const isParry = choice === "parry";
      const skillKey = isParry ? "closeCombat" : "agility";
      const label = isParry ? "Parera (Närstrid)" : "Undvika (Rörlighet)";
      const skill = defender.system.skill?.[skillKey];
      const attr = skill ? defender.system.attribute?.[skill.attribute] : null;
      const shieldBonus = isParry && hasShield ? 1 : 0;
      const dicePool = (Number(attr?.value) || 0) + (Number(skill?.value) || 0) + shieldBonus;

      const defenseRoll = await rollInlineYzurDice(defender, `${defender.name} – ${label}`, dicePool);
      const removed = defenseRoll.successCount || 0;
      remainingSuccesses = Math.max(0, remainingSuccesses - removed);
      const shieldText = shieldBonus > 0 ? " (inkl. +1T sköld)" : "";
      defenseSummary = `<p><b>${defender.name}</b> slog <b>${label}</b>${shieldText} och tog bort <b>${removed}</b> av ${attackSuccesses} framgångar.</p>`;
    }
  }

  // Om alla angriparens framgångar tagits bort gör anfallet 0 skada (även om vapnet har skadevärde)
  if (remainingSuccesses <= 0) {
    const content = buildCombatSummaryCardHtml(
      defender,
      `FÖRSVAR – ${defender.name}`,
      `${defenseSummary}<p style="margin: 4px 0 0 0;">Anfallet avvärjdes helt och gör <b>0 skada</b>.</p>`
    );
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: defender }),
      content,
      user: game.user.id,
    });
    return;
  }

  // 2. Beräkna skada efter kvarvarande framgångar
  let finalDamage = parsedBaseDamage + Math.max(0, remainingSuccesses - 1);
  let armorSummary = "";

  // 3. Automatiskt rustningsslag (sköldar ger inget passivt skydd)
  const armor = defender.items.find((i) => i.type === "armor" && !i.system?.isShield);
  const protectionDice = parseInt(armor?.system?.protection, 10) || 0;

  if (armor && protectionDice > 0 && finalDamage > 0) {
    const armorRoll = await rollInlineYzurDice(
      defender,
      `${defender.name} – Rustning (${armor.name})`,
      protectionDice
    );
    const absorbed = Math.min(finalDamage, armorRoll.successCount || 0);
    finalDamage = Math.max(0, finalDamage - absorbed);
    armorSummary = `<p><b>${armor.name}</b> minskade skadan med <b>${absorbed}</b>.</p>`;
  }

   let deathSummary = "";

  // 4. Applicera slutlig skada på försvararen
  if (finalDamage > 0) {
    if (defender.type === "player") {
      const currentDmg = parseInt(defender.system.damageValue, 10) || 0;
      const newDmg = currentDmg + finalDamage;
      await defender.update({ "system.damageValue": newDmg });
      deathSummary = await evaluateCriticalInjuryOnDamage(
        defender,
        currentDmg,
        newDmg
      );
    } else {

      const currentStr = parseInt(defender.system.attributes?.strength?.value, 10) || 0;
      const newStr = Math.max(0, currentStr - finalDamage);
      await defender.update({
        "system.attributes.strength.value": newStr,
      });
      if (defender.sheet?.rendered) {
        defender.sheet.render(false);
      }
      if (newStr <= 0) {
        await markActorDefeated(defender);
        deathSummary = `<p><b>${defender.name}</b> har gått ner på 0 i Styrka och dör!</p>`;
      }
    }
  }

  

  const content = buildCombatSummaryCardHtml(
    defender,
    `SKADA – ${defender.name}`,
    `${defenseSummary}${armorSummary}<p style="margin: 4px 0 0 0;"><b>${defender.name}</b> tar <b>${finalDamage}</b> i skada.</p>${deathSummary}`
  );

  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor: defender }),
    content,
    user: game.user.id,
  });
}

async function applyCombatDamageWithGmPrivilege(payload) {
  const defenderToken = payload.defenderTokenId
    ? canvas?.tokens?.get(payload.defenderTokenId)
    : null;
  const defender = defenderToken?.actor ?? game.actors.get(payload.defenderId);
  if (!defender) {
    ui.notifications.warn("Kunde inte hitta försvararen.");
    return false;
  }

  if (game.user.isGM) {
    await executeCombatDamageAsGm(payload);
    return true;
  }

  const hasActiveGm = game.users.some((u) => u.isGM && u.active);
  if (!hasActiveGm) {
    ui.notifications.warn("Ingen spelledare är inloggad för att applicera skadan på målet.");
    return false;
  }

  game.socket.emit("system.askhem1713", {
    type: "applyCombatDamage",
    payload,
  });
  return true;
}

export async function handleApplyCombatDamage(button) {
  const messageEl = button.closest("[data-message-id]");
  const messageId = messageEl?.dataset?.messageId;
  const message = messageId ? game.messages.get(messageId) : null;

  if (message?.getFlag("askhem1713", "damageApplied")) {
    markDamageButtonApplied(button);
    return;
  }

  const payload = {
    defenderId: button.dataset.defenderId,
    defenderTokenId: button.dataset.defenderTokenId,
    attackerId: button.dataset.attackerId,
    baseDamage: parseInt(button.dataset.baseDamage, 10) || 0,
    attackSuccesses: parseInt(button.dataset.attackSuccesses, 10) || 0,
    isRanged: button.dataset.isRanged === "1",
  };

  markDamageButtonApplied(button);

  if (message && game.user.isGM) {
    await message.setFlag("askhem1713", "damageApplied", true);
  }
  if (message) {
    game.socket.emit("system.askhem1713", {
      type: "markDamageButtonApplied",
      messageId: message.id,
    });
  }

  const handled = await applyCombatDamageWithGmPrivilege(payload);

  if (!handled) {
    if (message && (game.user.isGM || message.isAuthor)) {
      await message.unsetFlag("askhem1713", "damageApplied");
    }
    button.disabled = false;
    button.style.opacity = "1";
    button.style.cursor = "pointer";
    button.textContent = button.dataset.originalLabel || button.textContent;
  }
}

