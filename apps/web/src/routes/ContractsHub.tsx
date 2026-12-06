import { useState } from "react";
import RentList from "./RentList";
import DebtList from "./DebtList";
import { Icon } from "../components/Icon";

export default function ContractsHub() {
  const [tab, setTab] = useState<"rent" | "debt">("rent");
  return (
    <div>
      <div className="seg" style={{ marginBottom: 16, maxWidth: 420 }}>
        <button type="button" className={tab === "rent" ? "on" : ""} onClick={() => setTab("rent")}>
          <span className="row" style={{ justifyContent: "center", gap: 6 }}>
            <Icon name="building" />
            رهن و اجاره
          </span>
        </button>
        <button type="button" className={tab === "debt" ? "on" : ""} onClick={() => setTab("debt")}>
          <span className="row" style={{ justifyContent: "center", gap: 6 }}>
            <Icon name="scale" />
            بدهی و طلب
          </span>
        </button>
      </div>
      {tab === "rent" ? <RentList /> : <DebtList />}
    </div>
  );
}
