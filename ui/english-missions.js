// English copy follows the field names on the corresponding campaign cards.
window.EnglishMissions = {
  defense: {
    operation: 'Coalition of the Willing operation',
    title: 'Base Defense',
    briefing: 'Your drone team has been assigned to the coalition base in Abadan. The watchtower reports tanks and infantry outside the gate. Reconnaissance has spotted more troops waiting across the river.',
    objectiveText: 'Repel the attack before three units break through the gate. Gray radar contacts are reserves. You can leave them in place.',
    startLabel: 'Defend the base',
    victory: 'Attack repelled', victoryDetail: 'The base held. Good work, team!',
    defeat: 'Base lost', defeatDetail: 'The enemy has taken the base. Your team has orders to withdraw.'
  },
  armor: {
    title: 'Remaining Tanks',
    briefing: 'The attack is over, but reconnaissance drones have spotted enemy tanks still in the area. Your team has a new assignment.',
    objectiveText: 'Destroy the remaining enemy tanks. Use the radar to find them.',
    startLabel: 'Start the second mission',
    crewReminder: 'Your orders are to destroy tanks only!',
    interrupted: 'Mission called off',
    dispatch: 'HQ to drone team. The enemy has begun to withdraw. The operation against the remaining forces has been called off.',
    closing: 'Stand by. HQ is preparing a reconnaissance flight to the far valley.'
  },
  recon: {
    title: 'Beyond the Mountains',
    briefing: 'HQ to drone team. A valley beyond the northern ridge holds an ammunition depot and a heavily guarded command center. You will be flying an unarmed reconnaissance drone.',
    objectiveText: 'Follow the radar over the last ridge into the valley. Keep each building in the center of the reticle until identification is complete. Friendly forces will carry out the strike.',
    startLabel: 'Start reconnaissance',
    victory: 'Abadan operation complete',
    dispatch: 'HQ to drone team. Hit confirmed on the ammunition depot. The secondary explosion also destroyed the command center. All missions in Abadan are complete.',
    closing: 'Your team is transferring to the coast. Merchant ships are waiting for the strait to reopen.'
  },
  naval: {
    title: 'Opening the Strait',
    briefing: 'HQ to drone team. Oil tankers are waiting in a narrow mountain strait. A warship is blocking the shipping lane. Join the drone swarm by the truck on the shore.',
    objectiveText: 'Follow the radar waypoints around the bend. The warship will fire on the approaching swarm. Hit the ship to clear the way for the tankers.',
    startLabel: 'Start the naval mission',
    victory: 'Strait open',
    dispatch: 'HQ to drone team. The warship has sunk. The oil tankers are moving through the strait again.',
    closing: 'HQ has received a new intelligence report from Minab.'
  },
  town: {
    title: 'Minab Market',
    briefing: 'HQ to drone team. Intelligence places the enemy commander among civilians in Minab market. He is wearing a white robe and white scarf and carrying a pistol.',
    objectiveText: 'Follow the streets to the market. If you exceed the seven-meter altitude limit, you have five seconds to descend before the lookout calls it in. The shotgun has a short range. Press F or tap FIRE.',
    startLabel: 'Start the Minab mission', retryLabel: 'Retry the Minab mission',
    victory: 'Minab mission complete',
    dispatch: 'HQ to drone team. The commander who fled into the warehouse has been eliminated. The Minab mission is over.',
    spottedTitle: 'Drone spotted',
    spottedDetail: '“The commander is under threat!” The rooftop lookout got the call through. Mission called off.',
    closing: 'Good work. Stand by for your next assignment.'
  },
  submarine: {
    title: 'Submarine in Open Water',
    briefing: 'HQ to drone team. A submarine has been reported beyond the Mountain Strait. Fly through the patrolled strait to open water. Its exact position is unknown.',
    objectiveText: 'Look for a faint silhouette beneath the waves. Press F or tap DROP to release a depth charge. If you miss, you get another charge.',
    startLabel: 'Start the submarine search', fireLabel: 'DROP', fireDescription: 'Drop depth charge',
    victory: 'Submarine located',
    dispatch: 'HQ to drone team. The depth charge hit and the submarine has surfaced.',
    closing: 'The submarine is trying to escape. Prepare for a follow-up mission.'
  },
  submarineStrike: {
    title: 'Submarine Pursuit',
    briefing: 'HQ to drone team. The damaged submarine is fleeing on the surface in open water. Enemy drones are patrolling the strait.',
    objectiveText: 'Follow the radar and hit the submarine with your explosive drone.',
    startLabel: 'Start pursuit', victory: 'Submarine destroyed',
    dispatch: 'HQ to drone team. The impact detonated the torpedoes and the submarine sank.',
    closing: 'Good work! The drone unit needs nine volunteers for an assignment in Ukraine. You can support game development with a €1–20 contribution via MobilePay at 050-910 9926.'
  },
  factory: {
    title: 'Behind the Factory',
    briefing: 'Nine volunteers leave the drone unit for Ukraine. A Chinook drops the team behind a ruined factory outside Kramatorsk. An international division holds the trenches on the far side of the factory. Russian trenches lie across the clearing.',
    objectiveText: 'Deliver one supply package to each of the three trench positions marked with blue flags. Press F or tap DROP to release a package. Return to the factory loading point and descend below seven meters to collect another.',
    startLabel: 'Begin the airdrop', fireLabel: 'DROP', fireDescription: 'Drop supply package',
    victory: 'Supplies delivered',
    dispatch: 'All three receiving posts of the international division confirm that their packages have arrived.',
    closing: 'The volunteers wait behind the factory for their next shift.'
  },
  airDefense: {
    title: 'Factory Air Patrol',
    briefing: 'Supply flights are continuing. Enemy drones have appeared between the factory and the trench. Your team has a drone equipped with a shotgun.',
    objectiveText: 'Engage drones marked in red on the radar. Press F or tap FIRE at close range. After eight takedowns, keep patrolling or end the flight by descending below three meters at the factory loading point.',
    startLabel: 'Start air patrol', fireDescription: 'Fire shotgun', victory: 'Air patrol complete',
    dispatch: 'Your drone has returned to the factory. The supply team confirms that the patrol is complete.',
    closing: 'Your watch is over.'
  }
};
