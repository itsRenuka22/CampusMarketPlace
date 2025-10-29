import React from "react";

interface ModerationActionsProps {
  onAction: (action: string, notes: string) => void;
}

const ModerationActions: React.FC<ModerationActionsProps> = ({ onAction }) => {
  const [notes, setNotes] = React.useState("");

  const handleAction = (action: string) => {
    if (!notes) {
      alert("Please provide notes before performing an action.");
      return;
    }
    onAction(action, notes);
    setNotes("");
  };

  return (
    <div>
      <textarea
        placeholder="Enter notes..."
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
      <button onClick={() => handleAction("DISMISS")}>Dismiss</button>
      <button onClick={() => handleAction("RESOLVE")}>Resolve</button>
      <button onClick={() => handleAction("WARN")}>Warn</button>
      <button onClick={() => handleAction("SUSPEND")}>Suspend</button>
      <button onClick={() => handleAction("ESCALATE")}>Escalate</button>
      <button onClick={() => handleAction("CLOSE")}>Close</button>
    </div>
  );
};

export default ModerationActions;