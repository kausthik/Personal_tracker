import { Hammer } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getBuildsAction } from "@/src/actions/build.action";
import AddBuildDialog from "./add-build-dialog";
import BuildItem from "./build-item";

export default async function BuildsCard() {
  const builds = await getBuildsAction();

  return (
    <Card className="gap-0 rounded-2xl border border-border/70 bg-card py-0 shadow-xs ring-0">
      <CardHeader className="flex flex-row items-center gap-3 px-5 pt-5 pb-4 sm:px-6">
        <div className="flex size-9 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-400">
          <Hammer className="size-4.5" />
        </div>
        <div className="min-w-0 flex-1">
          <CardTitle className="text-base font-semibold">Build &amp; Read</CardTitle>
          <CardDescription className="text-xs">
            Each step you tick adds its marks to today&apos;s score (up to 20 a day).
          </CardDescription>
        </div>
        <AddBuildDialog />
      </CardHeader>

      <CardContent className="px-3 pb-4 sm:px-4">
        {builds.length === 0 ? (
          <p className="px-3 py-4 text-center text-xs text-muted-foreground">
            Nothing yet. Add something you want to build or read.
          </p>
        ) : (
          <div className="space-y-1">
            {builds.map((build) => (
              <BuildItem key={build.id} {...build} />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
