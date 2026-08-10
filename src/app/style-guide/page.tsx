import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableCellMono,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  PAYMENT_STATUS_BADGE_VARIANT,
  PAYMENT_STATUS_LABEL,
} from "@/lib/constants/status";
import { STYLE_GUIDE_SHIPMENT_ROWS, STYLE_GUIDE_STATS } from "./fake-data";

export default function StyleGuidePage() {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 p-8">
      <h1 className="text-2xl font-semibold">Style Guide</h1>

      <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {STYLE_GUIDE_STATS.map((stat) => (
          <Card key={stat.label}>
            <CardHeader>
              <CardTitle className="text-sm font-normal text-muted-foreground">
                {stat.label}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-mono text-2xl font-bold tabular-nums">
                {stat.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </section>

      <section>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Shipment ID</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Vehicle</TableHead>
              <TableHead>Bill Amount</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {STYLE_GUIDE_SHIPMENT_ROWS.map((row) => (
              <TableRow key={row.id}>
                <TableCellMono>{row.id}</TableCellMono>
                <TableCellMono>{row.dateOfLoading}</TableCellMono>
                <TableCell>{row.vehicleNumber}</TableCell>
                <TableCellMono>{row.billAmount}</TableCellMono>
                <TableCell>
                  <Badge variant={PAYMENT_STATUS_BADGE_VARIANT[row.paymentStatus]}>
                    {PAYMENT_STATUS_LABEL[row.paymentStatus]}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      <section>
        <Dialog>
          <DialogTrigger asChild>
            <Button>Open Sample Dialog</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Sample Themed Dialog</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              This dialog uses the shadcn default shell, themed with the
              locked design tokens.
            </p>
          </DialogContent>
        </Dialog>
      </section>
    </div>
  );
}
