import { McpError, ErrorCode } from '../lib/utils';
import { makeAdtRequest, return_error, return_response, getBaseUrl } from '../lib/utils';

const FILTER_OPERATORS = new Set(['=', '<>', '<', '<=', '>', '>=', 'LIKE']);

function columnName(value: unknown): string {
    const name = String(value ?? '').toUpperCase();
    // Plain column names only (/NS/FIELD allowed): this text goes straight into the SQL statement
    if (!/^[A-Z0-9_/]+$/.test(name)) {
        throw new McpError(ErrorCode.InvalidParams, `Invalid field name: ${value}`);
    }
    return name;
}

/** Builds the read-only SELECT; filter values are always quoted literals. */
export function buildTableQuery(tableName: string, fields?: any, filters?: any): string {
    for (const [name, list] of [['fields', fields], ['filters', filters]] as const) {
        if (list !== undefined && !Array.isArray(list)) {
            throw new McpError(ErrorCode.InvalidParams, `${name} must be an array`);
        }
    }
    const columns = fields?.length ? fields.map(columnName).join(', ') : '*';
    const conditions = (filters ?? []).map((filter: any) => {
        const field = columnName(filter?.field);
        const operator = String(filter.operator ?? '=').toUpperCase();
        if (!FILTER_OPERATORS.has(operator)) {
            throw new McpError(ErrorCode.InvalidParams, `Invalid filter operator: ${filter.operator}`);
        }
        if (typeof filter.value !== 'string' || /[\x00-\x1f\x7f]/.test(filter.value)) {
            throw new McpError(ErrorCode.InvalidParams, `Invalid filter value for ${field}`);
        }
        return `${field} ${operator} '${filter.value.replace(/'/g, "''")}'`;
    });
    const where = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '';
    return `SELECT ${columns} FROM ${tableName}${where}`;
}

export async function handleGetTableContents(args: any) {
    try {
        if (!args?.table_name) {
            throw new McpError(ErrorCode.InvalidParams, 'Table name is required');
        }
        const tableName = String(args.table_name).toUpperCase();
        // Guard against anything but a plain table/view name (namespaces like /NS/TAB are allowed)
        if (!/^[A-Z0-9_/]+$/.test(tableName)) {
            throw new McpError(ErrorCode.InvalidParams, `Invalid table name: ${args.table_name}`);
        }
        const query = buildTableQuery(tableName, args.fields, args.filters);
        const maxRows = args.max_rows || 100;
        const url = `${await getBaseUrl()}/sap/bc/adt/datapreview/freestyle`;
        const response = await makeAdtRequest(
            url,
            'POST',
            30000,
            query,
            { rowNumber: maxRows },
            { 'Content-Type': 'text/plain', 'Accept': 'application/xml, text/plain, */*' }
        );
        return return_response(response, args);
    } catch (error) {
        return return_error(error);
    }
}
