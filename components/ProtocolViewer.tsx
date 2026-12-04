import React from 'react';
import { MaintenanceTask } from '../types';

interface ProtocolViewerProps {
    tasks: MaintenanceTask[];
    readOnly?: boolean;
    onToggle?: (taskId: string, action: string) => void;
    className?: string;
}

export const ProtocolViewer: React.FC<ProtocolViewerProps> = ({ tasks, readOnly = false, onToggle, className = '' }) => {
    console.log('DEBUG: ProtocolViewer Render', { readOnly, tasksCount: tasks.length, hasOnToggle: !!onToggle });

    // Helper to calculate rowspans for the 'Group' column
    const getRowSpan = (taskIndex: number) => {
        const currentGroup = tasks[taskIndex].group;
        // If previous row has same group, rowspan is 0 (hidden)
        if (taskIndex > 0 && tasks[taskIndex - 1].group === currentGroup) {
            return 0;
        }
        // Count forward to find how many rows share this group
        let count = 1;
        for (let i = taskIndex + 1; i < tasks.length; i++) {
            if (tasks[i].group === currentGroup) {
                count++;
            } else {
                break;
            }
        }
        return count;
    };

    const renderFlag = (task: MaintenanceTask, actionKey: string) => {
        // Defensive check for actionFlags
        if (!task.actionFlags) return null;

        const isRequired = task.actionFlags[actionKey as keyof typeof task.actionFlags];
        const isChecked = task.checks?.[actionKey] || false;

        if (readOnly) {
            return isChecked ? (
                <div className="w-full h-full flex items-center justify-center">
                    <span className="text-black font-bold text-xs">X</span>
                </div>
            ) : <div className="w-full h-full flex items-center justify-center"><div className="w-1.5 h-1.5 bg-gray-300 rounded-full opacity-20"></div></div>;
        }

        return (
            <button
                type="button"
                className={`w-full h-full flex items-center justify-center cursor-pointer transition-colors focus:outline-none ${isChecked ? 'bg-emerald-100/50 hover:bg-emerald-200/50' : 'bg-transparent hover:bg-emerald-50'}`}
                onClick={(e) => {
                    e.preventDefault();
                    if (onToggle) onToggle(task.id, actionKey);
                }}
            >
                {isChecked ? (
                    <span className="text-emerald-700 font-bold text-lg leading-none transform scale-110">X</span>
                ) : (
                    <div className={`w-4 h-4 border-2 rounded transition-colors shadow-sm ${isRequired ? 'border-industrial-500 bg-white hover:border-emerald-500' : 'border-gray-300 bg-gray-50/50 hover:border-emerald-400'}`}></div>
                )}
            </button>
        );
    };

    return (
        <div className={`overflow-auto max-h-[65vh] border-2 border-black bg-white ${className}`}>
            <table className="w-full border-separate border-spacing-0 bg-white text-black text-xs font-sans">
                <thead className="sticky top-0 z-20 shadow-sm">
                    <tr className="bg-gray-200">
                        {/* Headers match the R-MANT-02 format exactly */}
                        <th rowSpan={2} className="bg-gray-200 border-r border-b border-black p-2 w-10 text-center">Nº</th>
                        <th rowSpan={2} className="bg-gray-200 border-r border-b border-black p-2 w-32 text-center font-bold">Grupo</th>
                        <th rowSpan={2} className="bg-gray-200 border-r border-b border-black p-2 text-center font-bold">Punto de intervención</th>
                        <th rowSpan={2} className="bg-gray-200 border-r border-b border-black p-2 text-center font-bold">Tipo de intervención</th>
                        <th rowSpan={2} className="bg-gray-200 border-r border-b border-black p-2 w-20 text-center font-bold text-[10px]">Ref. de interv. Cat. Mtto</th>

                        {/* Materiales / Repuestos Header */}
                        <th colSpan={4} className="border-r border-b border-black p-1 text-center font-bold bg-gray-300">Materiales / Repuestos</th>
                        <th rowSpan={2} className="bg-gray-200 border-r border-b border-black p-2 w-16 text-center font-bold text-[10px]">Tiem. Estim min</th>

                        {/* Action Matrix Headers (Vertical) */}
                        <th rowSpan={2} className="bg-gray-200 border-r border-b border-black p-1 w-8"><div className="w-4 mx-auto rotate-180 writing-mode-vertical text-[9px] font-bold">Desmontaje</div></th>
                        <th rowSpan={2} className="bg-gray-200 border-r border-b border-black p-1 w-8"><div className="w-4 mx-auto rotate-180 writing-mode-vertical text-[9px] font-bold">Limpieza</div></th>
                        <th rowSpan={2} className="bg-gray-200 border-r border-b border-black p-1 w-8"><div className="w-4 mx-auto rotate-180 writing-mode-vertical text-[9px] font-bold">Controlar</div></th>
                        <th rowSpan={2} className="bg-gray-200 border-r border-b border-black p-1 w-8"><div className="w-4 mx-auto rotate-180 writing-mode-vertical text-[9px] font-bold">Lubricacion</div></th>
                        <th rowSpan={2} className="bg-gray-200 border-r border-b border-black p-1 w-8"><div className="w-4 mx-auto rotate-180 writing-mode-vertical text-[9px] font-bold">Cambio</div></th>
                        <th rowSpan={2} className="bg-gray-200 border-r border-b border-black p-1 w-8"><div className="w-4 mx-auto rotate-180 writing-mode-vertical text-[9px] font-bold">Montaje</div></th>
                        <th rowSpan={2} className="bg-gray-200 border-r border-b border-black p-1 w-8"><div className="w-4 mx-auto rotate-180 writing-mode-vertical text-[9px] font-bold">Ajuste-Calib.</div></th>
                        <th rowSpan={2} className="bg-gray-200 border-b border-black p-1 w-8"><div className="w-4 mx-auto rotate-180 writing-mode-vertical text-[9px] font-bold">Llenado</div></th>
                    </tr>
                    <tr className="bg-gray-200">
                        <th className="bg-gray-200 border-r border-b border-black p-1 w-16 text-center font-bold text-[10px]">Tipo de Lub.</th>
                        <th className="bg-gray-200 border-r border-b border-black p-1 w-24 text-center font-bold text-[10px]">Nombre</th>
                        <th className="bg-gray-200 border-r border-b border-black p-1 w-16 text-center font-bold text-[10px]">Código</th>
                        <th className="bg-gray-200 border-r border-b border-black p-1 w-16 text-center font-bold text-[10px]">Cantidad</th>
                    </tr>
                </thead>
                <tbody>
                    {tasks.map((task, index) => {
                        const rowSpan = getRowSpan(index);
                        return (
                            <tr key={task.id} className="hover:bg-gray-50">
                                {/* Sequence */}
                                <td className="border-r border-b border-black p-1 text-center font-bold">{task.sequence}</td>

                                {/* Group with Rowspan */}
                                {rowSpan > 0 && (
                                    <td rowSpan={rowSpan} className="border-r border-b border-black p-2 text-center font-bold bg-gray-50 align-middle">
                                        {task.group}
                                    </td>
                                )}

                                {/* Main Content */}
                                <td className="border-r border-b border-black p-1.5 px-2 align-middle">{task.component}</td>
                                <td className="border-r border-b border-black p-1.5 px-2 align-middle">{task.activity}</td>

                                {/* Specs & Materials */}
                                <td className="border-r border-b border-black p-1 text-center font-mono text-[10px]">{task.referenceCode}</td>
                                <td className="border-r border-b border-black p-1 text-center text-[10px]">{task.lubricantType}</td>
                                <td className="border-r border-b border-black p-1 text-center text-[10px]">{task.lubricantName}</td>
                                <td className="border-r border-b border-black p-1 text-center text-[10px]">{task.lubricantCode}</td>
                                <td className="border-r border-b border-black p-1 text-center text-[10px]">{task.lubricantQuantity}</td>
                                <td className="border-r border-b border-black p-1 text-center font-bold">{task.estimatedTime}</td>

                                {/* Grid Checkboxes - Added explicit handlers on TDs for debugging */}
                                <td className="border-r border-b border-black p-0 h-10 w-10 relative">{renderFlag(task, 'disassemble')}</td>
                                <td
                                    className="border-r border-b border-black p-0 h-10 w-10 relative"
                                    onClick={() => console.log('DEBUG: TD Clean Clicked')}
                                >
                                    {renderFlag(task, 'clean')}
                                </td>
                                <td className="border-r border-b border-black p-0 h-10 w-10 relative">{renderFlag(task, 'inspect')}</td>
                                <td className="border-r border-b border-black p-0 h-10 w-10 relative">{renderFlag(task, 'lubricate')}</td>
                                <td className="border-r border-b border-black p-0 h-10 w-10 relative">{renderFlag(task, 'replace')}</td>
                                <td className="border-r border-b border-black p-0 h-10 w-10 relative">{renderFlag(task, 'mount')}</td>
                                <td className="border-r border-b border-black p-0 h-10 w-10 relative">{renderFlag(task, 'adjust')}</td>
                                <td className="border-b border-black p-0 h-10 w-10 relative">{renderFlag(task, 'refill')}</td>
                            </tr>
                        );
                    })}
                </tbody>
                <tfoot>
                    <tr className="bg-gray-100">
                        <td colSpan={9} className="p-2 text-right font-bold bg-gray-100 border-t border-r border-black">Total Tiempo Estimado:</td>
                        <td className="p-2 text-center font-bold border-t border-r border-black bg-white">
                            {tasks.reduce((acc, t) => acc + (t.estimatedTime || 0), 0)} min
                        </td>
                        <td colSpan={8} className="bg-gray-200 border-t border-black"></td>
                    </tr>
                </tfoot>
            </table>
            <style>{`
                .writing-mode-vertical {
                    writing-mode: vertical-rl;
                    text-orientation: mixed;
                }
            `}</style>
        </div>
    );
};
