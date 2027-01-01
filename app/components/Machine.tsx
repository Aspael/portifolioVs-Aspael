"use client";

import { useState } from "react";
import { useLang } from "./LanguageProvider";
import { Art3D, type Art } from "./Art3D";
import { ContactPanel, ExperiencePanel, Modal } from "./Handbook";
import { SkillBullets } from "./SkillBullets";

type Item = "contact" | "skills" | "work";

/* Máquina de lanches da calçada: cada "produto" mostra uma parte do currículo
   no visor. Os painéis são os mesmos do tablet. */
export function MachineModal({ onClose }: { onClose: () => void }) {
  const { t } = useLang();
  const [item, setItem] = useState<Item>("contact");
  const items: { id: Item; code: string; label: string; art: Art }[] = [
    { id: "contact", code: "A1", label: t.ui.machineContact, art: "dish" },
    { id: "skills", code: "A2", label: t.ui.skillsTitle, art: "drum" },
    { id: "work", code: "A3", label: t.ui.workTitle, art: "laptop" },
  ];

  return (
    <Modal label={t.ui.machineTitle} onClose={onClose} width="max-w-5xl">
      <div className="vm mt-8 text-paper">
        <p className="vm-sign">{t.ui.machineTitle}</p>
        <div className="grid gap-3 md:grid-cols-[190px_minmax(0,1fr)]">
          <div role="tablist" aria-label={t.ui.machineTitle} className="grid grid-cols-3 gap-2 md:grid-cols-1 md:content-start">
            {items.map((x) => (
              <button
                key={x.id}
                type="button"
                role="tab"
                id={`vm-tab-${x.id}`}
                aria-selected={item === x.id}
                aria-controls="vm-panel"
                onClick={() => setItem(x.id)}
                className="vm-item"
              >
                <Art3D name={x.art} size={128} className="vm-snack size-12 sm:size-16" />
                <span className="vm-label">{x.label}</span>
                <span className="vm-code" aria-hidden>{x.code}</span>
              </button>
            ))}
          </div>
          <div key={item} id="vm-panel" role="tabpanel" aria-labelledby={`vm-tab-${item}`} className="vm-glass">
            {item === "contact" && <ContactPanel />}
            {item === "skills" && <SkillBullets />}
            {item === "work" && <ExperiencePanel />}
          </div>
        </div>
        <div className="vm-slot" aria-hidden />
      </div>
    </Modal>
  );
}
