import GameMainMenu from "./GameMainMenu";

import FranchiseManagementMenu
  from "./FranchiseManagementMenu";

export default function PlayGMPage() {
  return (
    <GameMainMenu>
      <FranchiseManagementMenu />
    </GameMainMenu>
  );
}
