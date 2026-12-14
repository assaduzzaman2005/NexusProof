"use client";
import { useMemo, useState } from "react";
import {
  Background,
  ReactFlowProvider,
  useReactFlow,
  ReactFlow,
  MarkerType,
  Position,
  Handle,
  useNodesState,
  type NodeProps,
  type Node,
} from "@xyflow/react";
import {
  Landmark,
  GripHorizontal,
  Plus,
  Minus,
  Maximize,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  MapPin,
  UsersRound,
  Fingerprint,
} from "lucide-react";
import { motion } from "framer-motion";
import { layout, sheets, short, type Sheet } from "@/lib/caseMap";
import {
  mapTip,
  mapText,
  mapRole,
  mapRelation,
  findingText,
} from "@/lib/mapLocale";
import type { Language } from "@/lib/i18n";
import type { Screening } from "@/lib/screen";
import "@xyflow/react/dist/style.css";

type Entity = Node<{
  name: string;
  role: string;
  active: boolean;
  type: string;
  index: number;
  direction?: "from" | "to";
}>;
const sides = [Position.Top, Position.Right, Position.Bottom, Position.Left];
function EntityCard({ data: e }: NodeProps<Entity>) {
  const Icon =
    e.type === "asset"
      ? MapPin
      : e.type === "bid"
        ? UsersRound
        : e.type === "key"
          ? Fingerprint
          : Landmark;
  return (
    <div
      className="entity-card"
      data-direction={e.direction}
      data-active={e.active}
      title={e.name}
    >
      {sides.map((side) => (
        <span key={side}>
          <Handle id={side} type="source" position={side} />
          <Handle id={side} type="target" position={side} />
        </span>
      ))}
      <div>
        <Icon size={16} />
        <span>{e.role}</span>
        <GripHorizontal size={16} />
      </div>
      <footer>
        <b>{String(e.index + 1).padStart(2, "0")}</b>
        <strong dir="auto">{e.name}</strong>
      </footer>
    </div>
  );
}
const nodeTypes = { entity: EntityCard };
function MapZoom({ lang }: { lang: Language }) {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  const t = mapText[lang];
  return (
    <div className="map-zoom" dir="ltr">
      <button
        aria-label={t.zoomOut}
        title={t.zoomOut}
        onClick={() => void zoomOut()}
      >
        <Minus size={17} />
      </button>
      <button
        aria-label={t.zoomIn}
        title={t.zoomIn}
        onClick={() => void zoomIn()}
      >
        <Plus size={17} />
      </button>
      <button
        onClick={() =>
          void fitView({ padding: 0.12, minZoom: 0.0005, maxZoom: 1.18 })
        }
      >
        <Maximize size={16} />
        {t.fit}
      </button>
    </div>
  );
}
function Canvas({ d, s, lang }: { d: Screening; s: Sheet; lang: Language }) {
  const t = mapText[lang];
  const { links, names, coords } = useMemo(() => {
    const view = layout(d, s);
    if (window.innerWidth < 640) {
      if (view.names.length === 2)
        view.coords = [
          [140, 60],
          [140, 324],
        ];
      if (view.names.length === 3)
        view.coords = [
          [115, 55],
          [335, 227],
          [115, 400],
        ];
      if (view.names.length === 4)
        view.coords = [
          [110, 50],
          [360, 50],
          [360, 350],
          [110, 350],
        ];
    }
    return view;
  }, [d, s]);
  const [picked, pick] = useState(0);
  const l = links[picked];
  const [nodes, , change] = useNodesState<Entity>(
    names.map((name, i) => {
      const item = links.find((e) => e.from === name || e.to === name)!;
      return {
        id: String(i),
        type: "entity",
        position: { x: coords[i][0] - 100, y: coords[i][1] - 42 },
        data: {
          index: i,
          name,
          role: mapRole(name, links, t),
          active: false,
          type:
            item.type === "pledge" && item.from === name
              ? "asset"
              : item.type === "bid" && item.to === name
                ? "key"
                : item.type,
        },
      };
    }),
  );
  const edges = links.map((e, i) => {
    const a = names.indexOf(e.from),
      b = names.indexOf(e.to);
    const opposite = links.some((z) => z.to === e.from && z.from === e.to);
    const dx = coords[b][0] - coords[a][0],
      dy = coords[b][1] - coords[a][1];
    const side =
      opposite && !dx
        ? dy > 0
          ? 1
          : 3
        : opposite
          ? dx > 0
            ? 0
            : 2
          : Math.abs(dy) > 150 && Math.abs(dx) < 300
            ? dy > 0
              ? 2
              : 0
            : dx > 0
              ? 1
              : 3;
    const color =
      i === picked
        ? s.kind && s.kind !== "refund"
          ? "#a3420c"
          : "#006957"
        : "#597671";
    return {
      id: String(i),
      source: String(a),
      target: String(b),
      sourceHandle: sides[side],
      targetHandle: sides[opposite ? side : (side + 2) % 4],
      type: opposite ? "default" : "straight",
      label: "#" + (s.ids[i] + 1) + " · " + short(mapRelation(e, t), 16),
      labelStyle: {
        fontSize: 13,
        fontWeight: 650,
        fill: i === picked ? "#ffffff" : color,
      },
      labelBgPadding: [9, 6] as [number, number],
      labelBgBorderRadius: 13,
      labelBgStyle: {
        stroke: i === picked ? color : "#c2d5ce",
        fill: i === picked ? color : "#ffffff",
      },
      animated: i === picked,
      style: { strokeWidth: i === picked ? 2.8 : 1.8, stroke: color },
      markerEnd: { type: MarkerType.ArrowClosed, color },
      zIndex: i === picked ? 5 : 0,
    };
  });
  return (
    <>
      <ReactFlowProvider>
        <div className="relation-canvas" dir="ltr">
          <ReactFlow
            nodeTypes={nodeTypes}
            nodes={nodes.map<Entity>((n) => ({
              ...n,
              data: {
                ...n.data,
                role: mapRole(n.data.name, links, t),
                active: [l.from, l.to].includes(n.data.name),
                direction:
                  n.data.name === l.from
                    ? "from"
                    : n.data.name === l.to
                      ? "to"
                      : undefined,
              },
            }))}
            edges={edges}
            onNodesChange={change}
            onEdgeClick={(_, e) => pick(+e.id)}
            onNodeClick={(_, node) => {
              const options = links
                .map((e, i) =>
                  [e.from, e.to].includes(node.data.name) ? i : -1,
                )
                .filter((i) => i >= 0);
              pick(options[(options.indexOf(picked) + 1) % options.length]);
            }}
            fitView
            fitViewOptions={{ padding: 0.12, minZoom: 0.0005, maxZoom: 1.18 }}
            minZoom={0.0005}
            maxZoom={2}
            nodesConnectable={false}
            deleteKeyCode={null}
            zoomOnScroll={false}
            preventScrolling={false}
            panOnScroll={false}
            zoomOnDoubleClick={false}
            zoomActivationKeyCode={null}
            zoomOnPinch={false}
          >
            <Background gap={20} color="#bad1ca" />
          </ReactFlow>
        </div>
        <MapZoom lang={lang} />
      </ReactFlowProvider>
      {links.length > 8 ? (
        <select
          className="edge-picker"
          aria-label={t.select}
          value={picked}
          onChange={(e) => pick(+e.target.value)}
        >
          {links.map((e, i) => (
            <option key={i} value={i}>
              #{s.ids[i] + 1} · {e.from} → {e.to} · {mapRelation(e, t)}
            </option>
          ))}
        </select>
      ) : (
        <div className="trace-choices">
          {links.map((e, i) => (
            <button key={i} aria-pressed={picked === i} onClick={() => pick(i)}>
              #{s.ids[i] + 1} · {mapRelation(e, t)}
            </button>
          ))}
        </div>
      )}
      <motion.div
        className="trace-source"
        key={picked}
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 26 }}
        aria-live="polite"
      >
        <strong dir="ltr">
          <span className="route-id">
            {String(names.indexOf(l.from) + 1).padStart(2, "0")}
          </span>
          <bdi>{l.from}</bdi> <ArrowRight size={16} />{" "}
          <span className="route-id">
            {String(names.indexOf(l.to) + 1).padStart(2, "0")}
          </span>
          <bdi>{l.to}</bdi>
        </strong>
        <small>
          {t.page + " "}
          {l.page} {l.date && " · " + l.date} · #{s.ids[picked] + 1}
        </small>
        <blockquote dir="auto">{l.quote}</blockquote>
      </motion.div>
    </>
  );
}
export default function CaseMap({
  data: d,
  lang,
}: {
  data: Screening;
  lang: Language;
}) {
  const t = mapText[lang];
  const filters = [t.all, t.review, t.payment, t.bid, t.pledge];
  const views = [t.focus, t.graph, t.steps];
  const [filter, filterBy] = useState("all");
  const [mode, setMode] = useState("focus");
  const [full, toggle] = useState(false);
  const [reset, restore] = useState(0);
  const groups = useMemo(() => {
    const matches = (i: number) =>
      filter === "all" || filter === d.links[i].type;
    const basis = sheets(d);
    const subset =
      filter === "review"
        ? basis.filter((s) => s.kind && s.kind !== "refund")
        : basis
            .map((s) => ({ ...s, ids: s.ids.filter(matches) }))
            .filter((s) => s.ids.length);
    if (mode === "focus") return subset;
    const ids = [...new Set(subset.flatMap((s) => s.ids))].sort(
      (a, b) => a - b,
    );
    if (mode === "graph") return ids.length ? [{ ids }] : [];
    const pages: Sheet[] = [];
    for (let i = 0; i < ids.length; i += 36)
      pages.push({ ids: ids.slice(i, i + 36) });
    return pages;
  }, [d, filter, mode]);
  const [index, set] = useState(0);
  const s = groups[index];
  const label = (a: Sheet) => (a.kind ? findingText(a.kind, t) : t.other);
  return (
    <div
      className="case-map"
      lang={lang}
      dir={lang === "ar" ? "rtl" : "ltr"}
      data-full={full}
      onKeyDown={(e) => {
        if (e.key === "Escape") toggle(false);
      }}
    >
      <div className="map-tools">
        <div>
          <strong>{t.view}</strong>
          {["focus", "graph", "steps"].map((m, i) => (
            <button
              key={m}
              aria-pressed={mode === m}
              onClick={() => {
                if (m === "graph") filterBy("all");
                setMode(m);
                set(0);
              }}
            >
              {views[i]}
            </button>
          ))}
          <button
            onClick={() => {
              restore(reset + 1);
              filterBy("all");
              set(0);
            }}
          >
            {t.reset}
          </button>
          <button aria-pressed={full} onClick={() => toggle(!full)}>
            {full ? t.exit : t.full}
          </button>
        </div>
        <div>
          <strong>{t.filter}</strong>
          {["all", "review", "payment", "bid", "pledge"].map((k, i) => (
            <button
              key={k}
              aria-pressed={filter === k}
              onClick={() => {
                filterBy(k);
                set(0);
              }}
            >
              {filters[i]}
            </button>
          ))}
        </div>
      </div>
      <div
        className="map-feedback"
        role="status"
        key={mode + filter + index + reset}
      >
        <strong>
          {
            filters[
              ["all", "review", "payment", "bid", "pledge"].indexOf(filter)
            ]
          }
        </strong>
        <span>
          {new Set(groups.flatMap((g) => g.ids)).size} / {d.links.length}{" "}
          {t.links} · {views[["focus", "graph", "steps"].indexOf(mode)]}
        </span>
        {filter !== "all" && (
          <button
            onClick={() => {
              filterBy("all");
              set(0);
            }}
          >
            {t.clear}
          </button>
        )}
      </div>
      {!s ? (
        <p role="status">{t.empty}</p>
      ) : (
        <>
          {mode !== "graph" && (
            <div className="trace-toolbar">
              <select
                aria-label={t.map}
                value={index}
                onChange={(e) => set(+e.target.value)}
              >
                {groups.map((a, i) => (
                  <option key={i} value={i}>
                    {i + 1}/{groups.length} ·{" "}
                    {mode === "focus"
                      ? label(a)
                      : t.links +
                        " " +
                        (i * 36 + 1) +
                        "–" +
                        (i * 36 + a.ids.length)}{" "}
                    · {short(d.links[a.ids[0]].from)}
                  </option>
                ))}
              </select>
              <button
                aria-label={t.prev}
                disabled={!index}
                onClick={() => set(index - 1)}
              >
                <ChevronLeft />
              </button>
              <button
                aria-label={t.next}
                disabled={index === groups.length - 1}
                onClick={() => set(index + 1)}
              >
                <ChevronRight />
              </button>
            </div>
          )}
          {s.kind && <p>{mapTip(s.kind, lang)}</p>}
          {mode === "steps" ? (
            <ol className="steps">
              {s.ids.map((id) => {
                const e = d.links[id];
                return (
                  <li key={id}>
                    <strong>
                      #{id + 1} · {e.from} → {e.to}
                    </strong>
                    <div>
                      {mapRelation(e, t)} · {e.date} {t.page + " "}
                      {e.page}
                    </div>
                    <blockquote dir="auto">{e.quote}</blockquote>
                  </li>
                );
              })}
            </ol>
          ) : (
            <Canvas
              key={[index, mode, filter, reset, full].join("-")}
              d={d}
              s={s}
              lang={lang}
            />
          )}
        </>
      )}
    </div>
  );
}
