import * as React from "react";

const InsideFieldContext = React.createContext(false);

function useIsInsideField() {
  return React.useContext(InsideFieldContext);
}

export { InsideFieldContext, useIsInsideField };
