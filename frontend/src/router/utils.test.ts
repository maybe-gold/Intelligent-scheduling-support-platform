import { describe, expect, it } from "vitest";
import { flattenMenuArray, matchRoutes } from "./utils";

describe("flattenMenuArray", () => {
  it("打平菜单树，只保留叶子", () => {
    const tree = [
      { url: "/dashboard" },
      {
        url: undefined,
        children: [
          { url: "/a" },
          { url: undefined, children: [{ url: "/a/b" }] }
        ]
      }
    ];
    const leaves = flattenMenuArray(tree);
    expect(leaves.map((n) => n.url)).toEqual(["/dashboard", "/a", "/a/b"]);
  });

  it("children 为空数组的分组视为叶子", () => {
    const tree = [{ url: undefined, children: [] }];
    expect(flattenMenuArray(tree)).toHaveLength(1);
  });
});

describe("matchRoutes", () => {
  const routes = [
    { path: "/voucher/manage" },
    { path: "/voucher/manage/detail" },
    { path: "/voucher/manageX" },
    { path: "/warningCenter/warningSetting" }
  ];

  it("精确命中自身路径", () => {
    expect(matchRoutes(routes, [{ url: "/warningCenter/warningSetting" }])).toEqual([
      { path: "/warningCenter/warningSetting" }
    ]);
  });

  it("前缀匹配子路径（/a 命中 /a/b）", () => {
    expect(matchRoutes(routes, [{ url: "/voucher/manage" }]).map((r) => r.path)).toEqual([
      "/voucher/manage",
      "/voucher/manage/detail"
    ]);
  });

  it("不匹配仅共享前缀的路径（/a 不命中 /ab）", () => {
    expect(matchRoutes(routes, [{ url: "/voucher/manage" }]).some((r) => r.path === "/voucher/manageX")).toBe(false);
  });

  it("url 含正则元字符时按字面量匹配，不抛错", () => {
    const rs = [{ path: "/a(1)/list" }, { path: "/a1/list" }];
    expect(matchRoutes(rs, [{ url: "/a(1)" }]).map((r) => r.path)).toEqual(["/a(1)/list"]);
  });

  it("url 为空的叶子被忽略", () => {
    expect(matchRoutes(routes, [{ url: undefined }])).toEqual([]);
  });
});
