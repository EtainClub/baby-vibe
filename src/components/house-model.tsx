"use client";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type MouseEvent } from "react";
import { profileHref } from "@/lib/routes";
import { useHouseLanguage } from "./house-language";
import type { PublicUserProfile } from "@/types/user";

export default function HouseModel({
  people,
}: {
  people: PublicUserProfile[];
}) {
  const model = useRef<HTMLElement>(null);
  const overlay = useRef<HTMLDivElement | null>(null);
  const router = useRouter();
  const { t } = useHouseLanguage();
  useEffect(
    () => () => {
      overlay.current?.remove();
      overlay.current = null;
    },
    [],
  );
  async function enter(event: MouseEvent<HTMLAnchorElement>) {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const img = model.current?.querySelector("img");
    if (!img) return;
    event.preventDefault();
    if (overlay.current) return;
    const href = event.currentTarget.getAttribute("href")!;
    router.prefetch(href);
    const room = event.currentTarget.getBoundingClientRect();
    const bounds = img.getBoundingClientRect();
    const layer = document.createElement("div");
    layer.className = "entry-camera";
    const scene = img.cloneNode(false) as HTMLImageElement;
    scene.alt = "";
    Object.assign(scene.style, {
      left: bounds.left + "px",
      top: bounds.top + "px",
      width: bounds.width + "px",
      height: bounds.height + "px",
    });
    layer.append(scene);
    document.body.append(layer);
    overlay.current = layer;
    const x = room.left + room.width / 2,
      y = room.top + room.height / 2;
    const zoom =
      Math.max(innerWidth / room.width, innerHeight / room.height) * 1.08;
    scene.style.transformOrigin =
      x - bounds.left + "px " + (y - bounds.top) + "px";
    const label = document.createElement("span");
    label.textContent = event.currentTarget.getAttribute("aria-label");
    layer.append(label);
    await scene.animate(
      [
        { transform: "none" },
        {
          transform: `translate(${innerWidth / 2 - x}px,${innerHeight / 2 - y}px) scale(${zoom})`,
        },
      ],
      {
        duration: 940,
        easing: "cubic-bezier(.45,.02,.25,1)",
        fill: "forwards",
      },
    ).finished;
    if (overlay.current === layer) router.push(href);
  }
  return (
    <figure className="house-model" ref={model}>
      <Image
        src="/house/house.webp"
        alt={t(
          "옥상 정원 아래 따뜻하게 불을 밝힌 메이커들의 작업실",
          "A cutaway of warmly lit maker studios beneath a rooftop garden",
        )}
        width={1400}
        height={934}
        priority
      />
      {people.map((p, i) => {
        const row = Math.floor(i / 3);
        const col = i % 3;
        return (
          <Link
            onClick={enter}
            onPointerEnter={() => router.prefetch(profileHref(p.username))}
            data-resident={p.username}
            key={p.username}
            prefetch={false}
            className={
              "room-window" +
              (col === [0, 2, 1][row] || i === 0 ? " marked" : "")
            }
            style={{
              left: 10 + col * 23.5 + "%",
              top: 27 + row * 20.6 + "%",
            }}
            href={profileHref(p.username)}
            aria-label={t(
              p.displayName + "님의 방 방문",
              "Visit " + p.displayName + "'s room",
            )}
          >
            <span className="room-pin">
              <i />
              ROOM {(3 - row) * 100 + col + 1} ↗
            </span>
            <span className="room-occupant">{p.displayName} ↗</span>
          </Link>
        );
      })}
      {!people.length && (
        <Link className="room-pin pin-0" href="/people">
          <i />
          {t("방 둘러보기", "Explore rooms")} ↗
        </Link>
      )}
      <figcaption>
        <span>ROOM DIRECTORY</span>{" "}
        {t(
          "방을 눌러 이웃의 앱을 만나보세요",
          "Select a room to explore its apps",
        )}
      </figcaption>
    </figure>
  );
}
