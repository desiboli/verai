import { createCn } from "cn/config";

export const cn = createCn({
  extend: {
    classGroups: { "font-size": [{ text: ["body-md", "body-sm", "display-xl", "heading-lg"] }] },
  },
});
